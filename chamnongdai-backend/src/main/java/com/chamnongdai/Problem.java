package com.chamnongdai;

import org.springframework.http.HttpStatus;

public class Problem extends RuntimeException {
  public final HttpStatus status;
  public final String code;

  public Problem(HttpStatus status, String code) {
    super(code);
    this.status = status;
    this.code = code;
  }

  public static Problem bad(String code) {
    return new Problem(HttpStatus.BAD_REQUEST, code);
  }

  public static Problem missing() {
    return new Problem(HttpStatus.NOT_FOUND, "NOT_FOUND");
  }

  public static Problem conflict(String code) {
    return new Problem(HttpStatus.CONFLICT, code);
  }

  public static Problem forbidden() {
    return new Problem(HttpStatus.FORBIDDEN, "FORBIDDEN");
  }
}
