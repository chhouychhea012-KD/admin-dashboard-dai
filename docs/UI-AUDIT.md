# DropX Admin browser audit

All **145 sidebar screens** rendered in the local app at **1280 px** and **390 px** wide. The route check covered headings, rendered controls, link destinations, and horizontal overflow. Targeted interaction tests covered a 77-click button sample plus follow-up checks on navigation, search, the cart, checkout, and the wizard. Repeated controls were sampled. Coverage is for the in-app browser and the initial screen states. The [screen inventory](UI-INVENTORY.md) lists every route and source file.

## Workflow failures reproduced in the browser

| Area | How to reproduce | Result |
| --- | --- | --- |
| Breadcrumb navigation | Open the inbox and follow the Email breadcrumb. The same pattern occurs on 59 screens. | All 14 distinct group destinations listed below render the framework 404 page. |
| Product grid | On `/app/ecommerce/products/grid`, click Add to cart and then Cart (1). | The counter returns to zero and the browser stays on the grid. |
| Checkout total | On `/app/ecommerce/cart`, increase the first item's quantity once and click Proceed to Checkout. | The cart subtotal rises from $394.96 to $544.95 for five items. Checkout displays $394.96. Its summary reads the original fixture. |
| Order details | Open the destination of order #ORD-7821 on `/app/ecommerce/orders`. | The list shows Sarah Johnson and $1,299.99. The destination shows #ORD-5521, John Smith, and $169.96. |
| File downloads | Click Export on Orders, Download PDF on Invoice, or Download all or an invoice download icon on Billing. | Each displays an export or download success message. The corresponding source handlers only change the banner state. A separate browser download-event check was inconclusive. |
| Calendar action | On `/app/events/detail`, click Add to Calendar. | The page says “Link copied to clipboard.” The handler sets that message without copying a link or creating a calendar entry. Invite More likewise displays a sent confirmation without sending an invitation. |
| Form wizard | On `/modules/forms/wizard`, click Next twice, leaving the fields empty. | Both steps advance. On Confirm, Submit is disabled. The implementation disables it on the final step regardless of the values entered. |
| Global header | Open search, type `calendar`, and press Enter. Click the notification bell. | Search keeps the query in the input without displaying matches or navigating. The bell receives focus without opening a panel or the notifications page. |

### Broken breadcrumb destinations

| Area | Destinations that showed 404 | Screens affected |
| --- | --- | ---: |
| Applications | `/app/email`, `/app/events`, `/app/ecommerce`, `/app/e-learning`, `/app/social`, `/app/support-desk` | 32 |
| Pages | `/pages/user`, `/pages/misc` | 5 |
| Modules | `/modules/forms`, `/modules/tables`, `/modules/icons` | 12 |
| Components | `/components/navs-tabs`, `/components/pictures`, `/components/videos` | 10 |

The sidebar expands these groups. The breadcrumb turns the same group paths into links. [Breadcrumb implementation](../components/layout/breadcrumb.tsx)

## Other controls that appear actionable

The following controls were clicked in the browser. Demo forms were exercised locally. Authentication, payments, and messaging have no backend in this template. A primary action that gives no feedback can still leave a user unsure whether it worked.

| Screen | Control and observed behavior |
| --- | --- |
| E-commerce dashboard | **Add payment method** opens no form. |
| Chat | **Call**, **Video call**, **Attach**, and **Emoji** open no call, picker, or menu. |
| Email detail | The sample PDF attachment's download button, **Reply All**, and the sender's **Email** and **Profile** buttons produce no visible response. |
| Compose email | **Bold** and **Insert link** have no editing action. **Attach Files** inserts a preset PDF. **Save Draft** says it saved to a drafts folder, but its handler only sets a notice. |
| Product details and Add Product | **Add to Cart** produces no visible change. **Save as Draft** and **Publish Product** provide no save, validation, or navigation feedback. |
| Order details and Cart | **Refund** and **Print Invoice** on Order Details do nothing. **Contact support** in the cart opens no support destination. The separate Invoice screen has a browser print handler. |
| Courses and Trainer Profile | **Enroll** and **Edit Profile** produce no visible change. |
| Kanban | **Add Task** opens no editor. The task cards also have grab styling without a drag implementation. |
| Social | Feed like and comment counts and **Share** do nothing. **Mark all as read** leaves notifications unchanged. **Follow** leaves the follower state unchanged. |
| Support desk | **New Ticket** and **Add Contact** open no creation form. |
| All 18 authentication screens | The primary controls for sign-in, registration, requesting a reset link, resending a confirmation, resetting a password, and unlocking show no validation or next step across Simple, Card, and Split. |
| Profile and Settings | **Change Avatar**, **Save Changes**, and **Update Profile** produce no visible result. |
| Landing and Pricing | **Get Started**, **Learn More**, **Sign Up Free**, and the plan selection buttons provide no destination or selection feedback. |
| Associations and Invite People | **Add Member** opens no form. **Send Invite** provides no validation or submission feedback. |
| Form examples | The advanced-form tag removal button leaves the tag in place. **Submit Form** in the validation example gives no response. |
| Component examples | The alert and toast close buttons leave the examples visible. Cookie **Accept All**, **Manage**, **Save**, and **Decline** leave the notices in place. Pagination number and next buttons leave the example unchanged. The sample navbar's **Sign In** has no destination. These are component showcase pages. |

## Mobile layout

At a 390 px viewport, five screens had content wider than the main scrolling area. Billing and Student Overview put useful content beyond the right edge. The measurements below are CSS pixels from the browser, rounded to whole numbers.

| Route | Available width | Content width | Effect |
| --- | ---: | ---: | --- |
| `/app/ecommerce/billing` | 386 | 425 | The Download all button and invoice download column extend past the right edge. Visible in the mobile screenshot inspection. |
| `/app/e-learning/student-overview` | 386 | 420 | The course Status column and status values extend past the right edge. |
| `/components/popovers` | 390 | 457 | The popover examples extend the main content area by 67 px. |
| `/dashboard/crm` | 386 | 400 | The main area has 14 px of horizontal overflow. |
| `/modules/forms/wizard` | 390 | 401 | The main area has 11 px of horizontal overflow. |

## Additional findings from source inspection

| Location | Finding |
| --- | --- |
| Product, customer, email, and event lists | Detail links use a fixed destination and omit the selected record's identity. Product Edit and event Edit also route to creation forms. |
| Product details, Add Product, and empty cart | The heart button has no accessible name or action. The media drop zone advertises click and drop upload without an input or handler. The empty cart's Browse products action is an empty function. |
| Event creation and email detail | Creating an event only sets local confirmation state. Email Delete navigates back to the inbox without changing its records. Forward opens the composer without carrying the selected message. |
| Support Quick Links and account settings | Shortcut cards have a pointer cursor but no link or click handler. Settings' Change Password button has no submission handler. |
| Pricing alternative and bulk-select table | The monthly/yearly toggle is plain text. Bulk row selection works, but the Export and Delete buttons revealed by selecting rows have no handlers. |
| Advanced forms | The area labeled “Drag & drop files here, or click to browse” is a static container. The separate native file input below it is usable. |
| Lightbox, Sortable, Scrollspy, Tooltips, and Popovers | The gallery advertises fullscreen and arrow-key navigation but only implements hover styling. The sortable list has no reorder handler. Scrollspy has no active-section tracking. Tooltip and popover examples are permanently displayed. |
| Dialogs and slide-in panels | Both examples render overlays without dialog semantics, focus trapping, or an Escape handler. The modal's Submit and Delete actions only dismiss it. |
| Shared footer and breadcrumb labels | The footer reads “Distributed by a ThemeWagon.” Breadcrumb capitalization turns acronyms such as CRM into “Crm.” |

Source references for the main workflows include the [product grid](<../app/(admin)/app/ecommerce/products/grid/view.tsx>), [checkout](<../app/(admin)/app/ecommerce/checkout/view.tsx>), [orders](<../app/(admin)/app/ecommerce/orders/view.tsx>), [invoice](<../app/(admin)/app/ecommerce/invoice/view.tsx>), [billing](<../app/(admin)/app/ecommerce/billing/view.tsx>), [event detail](<../app/(admin)/app/events/detail/view.tsx>), and [form wizard](<../app/(admin)/modules/forms/wizard/view.tsx>).
