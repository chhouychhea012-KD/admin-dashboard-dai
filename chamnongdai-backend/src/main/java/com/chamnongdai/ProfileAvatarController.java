package com.chamnongdai;

import jakarta.servlet.http.HttpServletRequest;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.*;
import java.util.*;
import javax.imageio.ImageIO;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/profile/avatar")
public class ProfileAvatarController {
  private static final int MAX_BYTES = 2 * 1024 * 1024;
  private static final int MAX_DIMENSION = 4096;
  private static final int OUTPUT_SIZE = 256;
  private final Store store;
  private final Accounts accounts;

  public ProfileAvatarController(Store store, Accounts accounts) {
    this.store = store;
    this.accounts = accounts;
  }

  @GetMapping
  public ResponseEntity<byte[]> get() {
    var account = store.identity.current();
    var images =
        store.db.query(
            "select image_data from account_avatars where account_id=?",
            (rs, row) -> rs.getBytes(1),
            account.id);
    if (images.isEmpty()) throw Problem.missing();
    return ResponseEntity.ok()
        .cacheControl(CacheControl.noStore())
        .contentType(MediaType.IMAGE_PNG)
        .body(images.getFirst());
  }

  @PutMapping(consumes = {"image/png", "image/jpeg"})
  @Transactional
  public Object upload(HttpServletRequest request) throws IOException {
    var account = store.identity.current();
    if (request.getContentLengthLong() > MAX_BYTES) throw Problem.bad("AVATAR_TOO_LARGE");
    byte[] input = request.getInputStream().readNBytes(MAX_BYTES + 1);
    if (input.length > MAX_BYTES) throw Problem.bad("AVATAR_TOO_LARGE");
    byte[] image = normalize(input, request.getContentType());
    store.db.update(
        "insert into account_avatars(account_id,image_data) values (?,?) "
            + "on conflict (account_id) do update set image_data=excluded.image_data",
        account.id,
        image);
    account.avatarRevision = UUID.randomUUID();
    accounts.save(account);
    store.audit.own(account.id, "PROFILE_AVATAR_UPDATED", "ACCOUNT", account.id);
    return Map.of("avatarRevision", account.avatarRevision.toString());
  }

  @DeleteMapping
  @Transactional
  public Object remove() {
    var account = store.identity.current();
    store.db.update("delete from account_avatars where account_id=?", account.id);
    account.avatarRevision = null;
    accounts.save(account);
    store.audit.own(account.id, "PROFILE_AVATAR_REMOVED", "ACCOUNT", account.id);
    return Map.of("avatarRevision", "");
  }

  private byte[] normalize(byte[] input, String contentType) {
    try (var stream = ImageIO.createImageInputStream(new ByteArrayInputStream(input))) {
      if (stream == null) throw Problem.bad("INVALID_AVATAR");
      var readers = ImageIO.getImageReaders(stream);
      if (!readers.hasNext()) throw Problem.bad("INVALID_AVATAR");
      var reader = readers.next();
      try {
        String format = reader.getFormatName().toLowerCase(Locale.ROOT);
        boolean png = format.equals("png") && "image/png".equals(contentType);
        boolean jpeg =
            (format.equals("jpeg") || format.equals("jpg")) && "image/jpeg".equals(contentType);
        if (!png && !jpeg) throw Problem.bad("INVALID_AVATAR");
        reader.setInput(stream, true, true);
        int width = reader.getWidth(0), height = reader.getHeight(0);
        if (width < 1 || height < 1 || width > MAX_DIMENSION || height > MAX_DIMENSION)
          throw Problem.bad("INVALID_AVATAR");
        var original = reader.read(0);
        var result = new BufferedImage(OUTPUT_SIZE, OUTPUT_SIZE, BufferedImage.TYPE_INT_ARGB);
        var graphics = result.createGraphics();
        try {
          graphics.setRenderingHint(
              RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
          int side = Math.min(width, height);
          int x = (width - side) / 2, y = (height - side) / 2;
          graphics.drawImage(
              original, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE, x, y, x + side, y + side, null);
        } finally {
          graphics.dispose();
        }
        var output = new ByteArrayOutputStream();
        ImageIO.write(result, "png", output);
        return output.toByteArray();
      } finally {
        reader.dispose();
      }
    } catch (IOException | RuntimeException e) {
      if (e instanceof Problem p) throw p;
      throw Problem.bad("INVALID_AVATAR");
    }
  }
}
