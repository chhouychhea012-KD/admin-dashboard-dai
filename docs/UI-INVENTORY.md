# DropX Admin UI inventory

DropX Admin has **145 screens** across seven sidebar groups. The root path `/` redirects to `/dashboard`. Each route below corresponds to a page in the source tree. The inventory describes source behavior. Visual appearance and end-to-end behavior in a running browser were outside this review.

| Sidebar group | Screens |
| --- | ---: |
| [Dashboard](#dashboard) | 8 |
| [Application](#application) | 35 |
| [Layouts](#layouts) | 4 |
| [Pages](#pages) | 32 |
| [Modules](#modules) | 14 |
| [Components](#components) | 38 |
| [Utilities](#utilities) | 14 |
| **Total** | **145** |

## Shared interface

- **Navigation.** The admin shell includes a collapsible desktop sidebar, a mobile drawer, nested menu groups, a sticky header, a scrollable content area, and a footer. Page headers can include breadcrumbs, descriptions, and actions.
- **Header controls.** Ctrl+K or Command+K opens the search input. Search results and the notification bell are placeholders. Other controls toggle fullscreen or the light/dark theme. The user menu links to the demo profile, account settings, lock screen, and sign-in screen.
- **Appearance.** Geist sans and mono fonts, indigo accents, responsive grids, theme-aware charts, status badges, keyboard focus rings, reduced-motion styles, loading skeletons, and top-right toast support. The default theme follows the system setting.
- **Branding.** Admin and authentication layouts include the DataDropX credit and ThemeWagon distributor link. The admin footer also shows the product version.
- **Data.** Dashboards and application records use typed fixtures and page-local examples. Checkout simulates an order, chat generates local replies, and the email composer provides local feedback. Maps and sample media can load external resources.

## Dashboard

| Screen | Route and source | Contents and behavior |
| --- | --- | --- |
| Default | [`/dashboard`](<../app/(admin)/dashboard/page.tsx>) | Revenue and orders, site traffic, sales pipeline, support tickets, course and project progress, recent orders, and an activity feed. |
| Analytics | [`/dashboard/analytics`](<../app/(admin)/dashboard/analytics/page.tsx>) | Daily visits over 30 days, top pages, referral sources, and desktop, mobile, and tablet traffic. |
| CRM | [`/dashboard/crm`](<../app/(admin)/dashboard/crm/page.tsx>) | Lead and deal metrics, deals by stage, CRM activity, and sales representative performance. |
| E-commerce | [`/dashboard/ecommerce`](<../app/(admin)/dashboard/ecommerce/page.tsx>) | Sales, payment methods, monthly revenue, best sellers, order status, sales by category, and top customers. |
| LMS | [`/dashboard/lms`](<../app/(admin)/dashboard/lms/page.tsx>) | Enrollment trends, completion by category, quiz results, recent enrollments, and leading courses and instructors. |
| Management | [`/dashboard/management`](<../app/(admin)/dashboard/management/page.tsx>) | Task counts by project and status, project progress, and team performance. |
| SaaS | [`/dashboard/saas`](<../app/(admin)/dashboard/saas/page.tsx>) | Monthly and annual recurring revenue, growth, churn, revenue by plan, top accounts, and feature adoption. |
| Support Desk | [`/dashboard/support-desk`](<../app/(admin)/dashboard/support-desk/page.tsx>) | Open and resolved tickets, response time, satisfaction, resolution rate, and volume by category. |

## Application

Most interactive application pages keep their own React state. For example, the product grid, cart, and checkout each start with their own sample data. A change on one screen does not create a shared order.

| Screen | Route and source | Contents and behavior |
| --- | --- | --- |
| Calendar | [`/app/calendar`](<../app/(admin)/app/calendar/page.tsx>) | Browse months, return to today, and add an event to the displayed calendar. The sidebar shows upcoming events and a monthly summary. |
| Chat | [`/app/chat`](<../app/(admin)/app/chat/page.tsx>) | Search conversations, filter unread threads, send a local message, and see a simulated typing indicator and reply. A details panel lists shared files. |
| Inbox | [`/app/email/inbox`](<../app/(admin)/app/email/inbox/page.tsx>) | Search and filter messages, star them, select rows, mark messages read or unread, and remove them from the local inbox. |
| Email Detail | [`/app/email/detail`](<../app/(admin)/app/email/detail/page.tsx>) | Read a sample thread, inspect attachments and sender details, star the message, and append a local reply. |
| Compose | [`/app/email/compose`](<../app/(admin)/app/email/compose/page.tsx>) | Enter recipients, CC, subject, and body. The attachment, draft, and send controls simulate composing a message. |
| Create an Event | [`/app/events/create`](<../app/(admin)/app/events/create/page.tsx>) | Enter dates, times, venue or meeting URL, capacity, and guest emails. The form validates input and shows a local confirmation. |
| Event Detail | [`/app/events/detail`](<../app/(admin)/app/events/detail/page.tsx>) | View an agenda and attendee list, search attendees, change RSVP, and save or cancel the sample event locally. |
| Event List | [`/app/events/list`](<../app/(admin)/app/events/list/page.tsx>) | Search events, filter by type, switch between grid and list, and toggle saved and registration states. |
| Product List | [`/app/ecommerce/products`](<../app/(admin)/app/ecommerce/products/page.tsx>) | Search the catalog, filter by category, status, or price range, paginate, select products, and remove rows locally. |
| Product Grid | [`/app/ecommerce/products/grid`](<../app/(admin)/app/ecommerce/products/grid/page.tsx>) | Browse grid or list views, search and filter, toggle favorites, and increment a local cart count. |
| Product Details | [`/app/ecommerce/products/details`](<../app/(admin)/app/ecommerce/products/details/page.tsx>) | Sample product page for Wireless Headphones Pro with product information and an Add to Cart control. |
| Add Product | [`/app/ecommerce/products/new`](<../app/(admin)/app/ecommerce/products/new/page.tsx>) | Product entry form with description, pricing, SKU, category, tags, stock, and media. Draft and publish are demo controls. |
| Order List | [`/app/ecommerce/orders`](<../app/(admin)/app/ecommerce/orders/page.tsx>) | Search and filter orders, paginate, and remove selected rows locally. Export displays a confirmation banner. |
| Order Details | [`/app/ecommerce/orders/details`](<../app/(admin)/app/ecommerce/orders/details/page.tsx>) | Sample delivered order with line items, total, customer, shipping address, and refund and print controls. |
| Customers | [`/app/ecommerce/customers`](<../app/(admin)/app/ecommerce/customers/page.tsx>) | Search customers, filter by status or spending, page through results, and remove a customer from the local list. |
| Customer Details | [`/app/ecommerce/customers/details`](<../app/(admin)/app/ecommerce/customers/details/page.tsx>) | Sample customer profile with contact information, spending metrics, and recent orders. |
| Shopping Cart | [`/app/ecommerce/cart`](<../app/(admin)/app/ecommerce/cart/page.tsx>) | Change quantities, remove items, apply a sample promotion, and review the recalculated totals before opening checkout. |
| Checkout | [`/app/ecommerce/checkout`](<../app/(admin)/app/ecommerce/checkout/page.tsx>) | Enter shipping and payment details, validate fields, and display a simulated order confirmation. |
| Billing | [`/app/ecommerce/billing`](<../app/(admin)/app/ecommerce/billing/page.tsx>) | Switch sample plans, add or remove payment cards locally, and view billing history. Download actions display feedback. |
| Invoice | [`/app/ecommerce/invoice`](<../app/(admin)/app/ecommerce/invoice/page.tsx>) | Review line items, discount, tax, and total. Print opens the browser dialog. Mark as paid and Download PDF update the page locally. |
| Course | [`/app/e-learning/course`](<../app/(admin)/app/e-learning/course/page.tsx>) | Course catalog cards with course information and enrollment controls. |
| Student Overview | [`/app/e-learning/student-overview`](<../app/(admin)/app/e-learning/student-overview/page.tsx>) | Student summary with GPA, study hours, assignments, course progress, grades, and status. |
| Trainer Profile | [`/app/e-learning/trainer-profile`](<../app/(admin)/app/e-learning/trainer-profile/page.tsx>) | Instructor profile with student counts, revenue, ratings, and published courses. |
| Kanban | [`/app/kanban`](<../app/(admin)/app/kanban/page.tsx>) | Four columns show tasks, assignees, and priorities. Add Task and drag styling are visual examples. |
| Feed | [`/app/social/feed`](<../app/(admin)/app/social/feed/page.tsx>) | Team posts, engagement counts, and a share control. |
| Activity Log | [`/app/social/activity-log`](<../app/(admin)/app/social/activity-log/page.tsx>) | Chronological record of sample team activity. |
| Notifications | [`/app/social/notifications`](<../app/(admin)/app/social/notifications/page.tsx>) | Sample notifications with read indicators and a Mark all as read control. |
| Followers | [`/app/social/followers`](<../app/(admin)/app/social/followers/page.tsx>) | Follower cards with names, roles, follower counts, and follow status. |
| Table View | [`/app/support-desk/table`](<../app/(admin)/app/support-desk/table/page.tsx>) | Ticket table with subject, assignee, priority, status, creation date, and a New Ticket control. |
| Card View | [`/app/support-desk/cards`](<../app/(admin)/app/support-desk/cards/page.tsx>) | Card-based view of sample support tickets and their statuses. |
| Contacts | [`/app/support-desk/contacts`](<../app/(admin)/app/support-desk/contacts/page.tsx>) | Contact directory with company, ticket count, status, and an Add Contact control. |
| Contact Detail | [`/app/support-desk/contacts/detail`](<../app/(admin)/app/support-desk/contacts/detail/page.tsx>) | Sample contact profile with open ticket count, resolution metrics, and ticket history. |
| Tickets Preview | [`/app/support-desk/tickets`](<../app/(admin)/app/support-desk/tickets/page.tsx>) | Single support conversation with ticket metadata for a dashboard login issue. |
| Quick Links | [`/app/support-desk/quick-links`](<../app/(admin)/app/support-desk/quick-links/page.tsx>) | Cards for commonly used support resources. |
| Reports | [`/app/support-desk/reports`](<../app/(admin)/app/support-desk/reports/page.tsx>) | Ticket volume, resolution rate, first-response time, satisfaction, weekly volume, and category breakdown. |

## Layouts

These four pages display layout diagrams inside the standard admin shell.

| Screen | Route and source | Contents and behavior |
| --- | --- | --- |
| Navbar Vertical | [`/layouts/navbar-vertical`](<../app/(admin)/layouts/navbar-vertical/page.tsx>) | Preview of a sidebar beside the main content. |
| Top Nav | [`/layouts/top-nav`](<../app/(admin)/layouts/top-nav/page.tsx>) | Preview of a horizontal navigation bar above the content. |
| Double Top | [`/layouts/double-top`](<../app/(admin)/layouts/double-top/page.tsx>) | Preview of two stacked horizontal navigation bars. |
| Combo Nav | [`/layouts/combo-nav`](<../app/(admin)/layouts/combo-nav/page.tsx>) | Preview combining a top bar with a vertical sidebar. |

## Pages

Authentication screens have a separate shell. Simple uses a compact centered layout, Card wraps the content in a panel, and Split adds a second branded column on large screens. Account actions demonstrate the screens of an authentication flow. The error pages are directly visitable examples.

| Screen | Route and source | Contents and behavior |
| --- | --- | --- |
| Starter | [`/pages/starter`](<../app/(admin)/pages/starter/page.tsx>) | Minimal page with a breadcrumb, heading, and welcome card. |
| Landing | [`/pages/landing`](<../app/(admin)/pages/landing/page.tsx>) | Marketing page preview with a hero, feature sections, and signup calls to action. |
| Simple Login | [`/auth/simple/login`](<../app/(auth)/auth/simple/login/page.tsx>) | Email, password, remember-me control, and links to recovery and registration. |
| Simple Register | [`/auth/simple/register`](<../app/(auth)/auth/simple/register/page.tsx>) | Full name, email, password, confirmation, and a sign-in link. |
| Simple Forgot Password | [`/auth/simple/forgot-password`](<../app/(auth)/auth/simple/forgot-password/page.tsx>) | Email field and reset-link request control. |
| Simple Confirm Mail | [`/auth/simple/confirm-mail`](<../app/(auth)/auth/simple/confirm-mail/page.tsx>) | Check-your-email message, resend control, and return-to-login link. |
| Simple Reset Password | [`/auth/simple/reset-password`](<../app/(auth)/auth/simple/reset-password/page.tsx>) | New password and confirmation fields. |
| Simple Lock Screen | [`/auth/simple/lock-screen`](<../app/(auth)/auth/simple/lock-screen/page.tsx>) | Demo user's identity, password field, and unlock control. |
| Card Login | [`/auth/card/login`](<../app/(auth)/auth/card/login/page.tsx>) | Email, password, remember-me control, and links to recovery and registration. |
| Card Register | [`/auth/card/register`](<../app/(auth)/auth/card/register/page.tsx>) | Full name, email, password, confirmation, and a sign-in link. |
| Card Forgot Password | [`/auth/card/forgot-password`](<../app/(auth)/auth/card/forgot-password/page.tsx>) | Email field and reset-link request control. |
| Card Confirm Mail | [`/auth/card/confirm-mail`](<../app/(auth)/auth/card/confirm-mail/page.tsx>) | Check-your-email message, resend control, and return-to-login link. |
| Card Reset Password | [`/auth/card/reset-password`](<../app/(auth)/auth/card/reset-password/page.tsx>) | New password and confirmation fields. |
| Card Lock Screen | [`/auth/card/lock-screen`](<../app/(auth)/auth/card/lock-screen/page.tsx>) | Demo user's identity, password field, and unlock control. |
| Split Login | [`/auth/split/login`](<../app/(auth)/auth/split/login/page.tsx>) | Email, password, remember-me control, and links to recovery and registration. |
| Split Register | [`/auth/split/register`](<../app/(auth)/auth/split/register/page.tsx>) | Full name, email, password, confirmation, and a sign-in link. |
| Split Forgot Password | [`/auth/split/forgot-password`](<../app/(auth)/auth/split/forgot-password/page.tsx>) | Email field and reset-link request control. |
| Split Confirm Mail | [`/auth/split/confirm-mail`](<../app/(auth)/auth/split/confirm-mail/page.tsx>) | Check-your-email message, resend control, and return-to-login link. |
| Split Reset Password | [`/auth/split/reset-password`](<../app/(auth)/auth/split/reset-password/page.tsx>) | New password and confirmation fields. |
| Split Lock Screen | [`/auth/split/lock-screen`](<../app/(auth)/auth/split/lock-screen/page.tsx>) | Demo user's identity, password field, and unlock control. |
| Profile | [`/pages/user/profile`](<../app/(admin)/pages/user/profile/page.tsx>) | Demo user profile, avatar control, name, email, bio, and location fields. |
| Settings | [`/pages/user/settings`](<../app/(admin)/pages/user/settings/page.tsx>) | Account details, language, notification preferences, and password fields. |
| Pricing Default | [`/pages/pricing`](<../app/(admin)/pages/pricing/page.tsx>) | Plan cards with pricing, features, and a Get Started control. |
| Pricing Alt | [`/pages/pricing/alt`](<../app/(admin)/pages/pricing/alt/page.tsx>) | Plan cards display monthly and annual prices together. |
| FAQ Basic | [`/pages/faq`](<../app/(admin)/pages/faq/page.tsx>) | Question-and-answer cards. |
| FAQ Alt | [`/pages/faq/alt`](<../app/(admin)/pages/faq/alt/page.tsx>) | Frequently asked questions organized by category. |
| FAQ Accordion | [`/pages/faq/accordion`](<../app/(admin)/pages/faq/accordion/page.tsx>) | Open and close individual answers. |
| 404 | [`/errors/404`](<../app/(admin)/errors/404/page.tsx>) | Page Not Found example with a Go Home control. |
| 500 | [`/errors/500`](<../app/(admin)/errors/500/page.tsx>) | Internal Server Error example with a Go Home control. |
| Associations | [`/pages/misc/associations`](<../app/(admin)/pages/misc/associations/page.tsx>) | Member directory with names, roles, email addresses, and an Add Member control. |
| Invite People | [`/pages/misc/invite`](<../app/(admin)/pages/misc/invite/page.tsx>) | Invitation form with email, role, and optional personal message. |
| Privacy Policy | [`/pages/misc/privacy-policy`](<../app/(admin)/pages/misc/privacy-policy/page.tsx>) | Sample policy covering collection, use, sharing, security, rights, and contact information. |

## Modules

| Screen | Route and source | Contents and behavior |
| --- | --- | --- |
| Basic | [`/modules/forms/basic`](<../app/(admin)/modules/forms/basic/page.tsx>) | Text inputs, selects, textareas, checkboxes, and radio buttons. |
| Advance | [`/modules/forms/advance`](<../app/(admin)/modules/forms/advance/page.tsx>) | Date controls, range slider, file upload, and tag input examples. |
| Floating Labels | [`/modules/forms/floating-labels`](<../app/(admin)/modules/forms/floating-labels/page.tsx>) | Floating-label text and other form inputs. |
| Wizard | [`/modules/forms/wizard`](<../app/(admin)/modules/forms/wizard/page.tsx>) | Move through Account, Personal, and Confirm steps while retaining the entered values in the wizard. |
| Validation | [`/modules/forms/validation`](<../app/(admin)/modules/forms/validation/page.tsx>) | Examples of valid and invalid fields, feedback messages, and a sample form. |
| Basic Tables | [`/modules/tables/basic`](<../app/(admin)/modules/tables/basic/page.tsx>) | Sample user table with name, email, role, and status. |
| Advance Tables | [`/modules/tables/advance`](<../app/(admin)/modules/tables/advance/page.tsx>) | Search, sort, select, and paginate a sample orders table. |
| Bulk Select | [`/modules/tables/bulk-select`](<../app/(admin)/modules/tables/bulk-select/page.tsx>) | Select individual employees or all rows and clear the selection. The bulk toolbar also displays export and delete controls. |
| Charts | [`/modules/charts/recharts`](<../app/(admin)/modules/charts/recharts/page.tsx>) | Monthly revenue bar chart and a users-versus-sessions line chart with Recharts. |
| Font Awesome | [`/modules/icons/font-awesome`](<../app/(admin)/modules/icons/font-awesome/page.tsx>) | Font Awesome-style gallery using Lucide icons. |
| Bootstrap Icons | [`/modules/icons/bootstrap`](<../app/(admin)/modules/icons/bootstrap/page.tsx>) | Bootstrap-style gallery using Lucide icons. |
| Feather | [`/modules/icons/feather`](<../app/(admin)/modules/icons/feather/page.tsx>) | Feather-style gallery using Lucide icons. |
| Material Icons | [`/modules/icons/material`](<../app/(admin)/modules/icons/material/page.tsx>) | Material-style gallery using Lucide icons. |
| Maps | [`/modules/maps`](<../app/(admin)/modules/maps/page.tsx>) | Pan and zoom a Leaflet map with OpenStreetMap tiles and city markers for Dhaka, Chattogram, Sylhet, and Khulna. |

## Components

| Screen | Route and source | Contents and behavior |
| --- | --- | --- |
| Accordion | [`/components/accordion`](<../app/(admin)/components/accordion/page.tsx>) | Expand and close panels in four examples covering FAQs, product features, settings, and a process timeline. |
| Alerts | [`/components/alerts`](<../app/(admin)/components/alerts/page.tsx>) | Contextual message variants and a dismissible-alert design. |
| Animated Icons | [`/components/animated-icons`](<../app/(admin)/components/animated-icons/page.tsx>) | Pulse, spin, bounce, and ping animations with usage examples. |
| Badges | [`/components/badges`](<../app/(admin)/components/badges/page.tsx>) | Status badge variants and examples inside other UI. |
| Breadcrumbs | [`/components/breadcrumbs`](<../app/(admin)/components/breadcrumbs/page.tsx>) | Simple, icon-based, and custom-separator breadcrumb trails. |
| Buttons | [`/components/buttons`](<../app/(admin)/components/buttons/page.tsx>) | Button variants, sizes, icon treatments, and normal, disabled, and loading states. |
| Cards | [`/components/cards`](<../app/(admin)/components/cards/page.tsx>) | Basic cards, cards with footers, image cards, and horizontal cards. |
| Carousel | [`/components/carousel`](<../app/(admin)/components/carousel/page.tsx>) | Navigate sample slides with previous, next, and slide indicators. |
| Collapse | [`/components/collapse`](<../app/(admin)/components/collapse/page.tsx>) | Toggle individual content sections. |
| Cookie Notice | [`/components/cookie-notice`](<../app/(admin)/components/cookie-notice/page.tsx>) | Bottom-bar, floating-card, and cookie-preference designs. |
| CountUp | [`/components/countup`](<../app/(admin)/components/countup/page.tsx>) | Animated statistics and a monthly goal counter. |
| Dropdowns | [`/components/dropdowns`](<../app/(admin)/components/dropdowns/page.tsx>) | Menu examples with plain options, dividers, and icons. |
| List Group | [`/components/list-group`](<../app/(admin)/components/list-group/page.tsx>) | Basic lists, badge lists, action rows, and borderless lists. |
| Modals | [`/components/modals`](<../app/(admin)/components/modals/page.tsx>) | Open and close basic, confirmation, and form dialogs. |
| Navs | [`/components/navs-tabs/navs`](<../app/(admin)/components/navs-tabs/navs/page.tsx>) | Navigation pill and link styles. |
| Navbar | [`/components/navs-tabs/navbar`](<../app/(admin)/components/navs-tabs/navbar/page.tsx>) | Default and dark navigation bar examples. |
| Tabs | [`/components/navs-tabs/tabs`](<../app/(admin)/components/navs-tabs/tabs/page.tsx>) | Switch between tabbed content panels in basic and pill-style examples. |
| Offcanvas | [`/components/offcanvas`](<../app/(admin)/components/offcanvas/page.tsx>) | Open and close a slide-in side panel. |
| Pagination | [`/components/pagination`](<../app/(admin)/components/pagination/page.tsx>) | Page numbers, previous and next controls, and simple pagination designs. |
| Avatars | [`/components/pictures/avatars`](<../app/(admin)/components/pictures/avatars/page.tsx>) | Avatar sizes, image avatars, and grouped avatars. |
| Images | [`/components/pictures/images`](<../app/(admin)/components/pictures/images/page.tsx>) | Examples of image shapes, borders, and shadows. |
| Figures | [`/components/pictures/figures`](<../app/(admin)/components/pictures/figures/page.tsx>) | Images paired with captions and a bordered figure. |
| Hoverbox | [`/components/pictures/hoverbox`](<../app/(admin)/components/pictures/hoverbox/page.tsx>) | Hover effects including zoom, overlay captions, and blur. |
| Lightbox | [`/components/pictures/lightbox`](<../app/(admin)/components/pictures/lightbox/page.tsx>) | Gallery tiles show a magnifier on hover. Fullscreen viewing is a design example. |
| Placeholder | [`/components/placeholder`](<../app/(admin)/components/placeholder/page.tsx>) | Animated skeletons for cards, tables, and image grids. |
| Popovers | [`/components/popovers`](<../app/(admin)/components/popovers/page.tsx>) | Four static popover placements with directional arrows. |
| Progress Bar | [`/components/progress-bar`](<../app/(admin)/components/progress-bar/page.tsx>) | Progress bars in multiple colors and sizes. |
| Scrollspy | [`/components/scrollspy`](<../app/(admin)/components/scrollspy/page.tsx>) | Section navigation beside sample article content. The active-section example is static. |
| Search | [`/components/search`](<../app/(admin)/components/search/page.tsx>) | Plain and icon search fields and a suggested-results layout. |
| Sortable | [`/components/sortable`](<../app/(admin)/components/sortable/page.tsx>) | Task rows with priority badges and drag handles. The displayed order is fixed. |
| Spinners | [`/components/spinners`](<../app/(admin)/components/spinners/page.tsx>) | Animated loading rings and bouncing dots in different sizes and colors. |
| Timeline | [`/components/timeline`](<../app/(admin)/components/timeline/page.tsx>) | A vertical event timeline. |
| Toasts | [`/components/toasts`](<../app/(admin)/components/toasts/page.tsx>) | Toast notification variants and a minimal toast design. |
| Tooltips | [`/components/tooltips`](<../app/(admin)/components/tooltips/page.tsx>) | Four tooltip placements showing text and pointer alignment. |
| Treeview | [`/components/treeview`](<../app/(admin)/components/treeview/page.tsx>) | A file explorer showing nested folders and files. |
| Typed Text | [`/components/typed-text`](<../app/(admin)/components/typed-text/page.tsx>) | A pulsing typewriter-style cursor and a set of sample phrases. |
| Embed | [`/components/videos/embed`](<../app/(admin)/components/videos/embed/page.tsx>) | Placeholder video frames for widescreen, standard, and square aspect ratios. |
| Plyr | [`/components/videos/plyr`](<../app/(admin)/components/videos/plyr/page.tsx>) | Native browser video and audio players with controls and external sample media. |

## Utilities

| Screen | Route and source | Contents and behavior |
| --- | --- | --- |
| Background | [`/utilities/background`](<../app/(admin)/utilities/background/page.tsx>) | Theme background colors and gradient samples. |
| Borders | [`/utilities/borders`](<../app/(admin)/utilities/borders/page.tsx>) | Border style, radius, and color. |
| Colored Links | [`/utilities/colored-links`](<../app/(admin)/utilities/colored-links/page.tsx>) | Link colors and examples in running text. |
| Colors | [`/utilities/colors`](<../app/(admin)/utilities/colors/page.tsx>) | Theme color tokens and extended palettes. |
| Display | [`/utilities/display`](<../app/(admin)/utilities/display/page.tsx>) | Examples of display modes. |
| Flex | [`/utilities/flex`](<../app/(admin)/utilities/flex/page.tsx>) | Flex direction, justification, and item alignment. |
| Float | [`/utilities/float`](<../app/(admin)/utilities/float/page.tsx>) | Text wrapping around left-floated, right-floated, and un-floated elements. |
| Grid | [`/utilities/grid`](<../app/(admin)/utilities/grid/page.tsx>) | Two-, three-, four-column, and responsive grids. |
| Sizing | [`/utilities/sizing`](<../app/(admin)/utilities/sizing/page.tsx>) | Width, max-width, and height illustrated with bars. |
| Spacing | [`/utilities/spacing`](<../app/(admin)/utilities/spacing/page.tsx>) | Padding, margins, and gaps between items. |
| Stretched Link | [`/utilities/stretched-link`](<../app/(admin)/utilities/stretched-link/page.tsx>) | Examples of extending a link's clickable area across a card. |
| Typography | [`/utilities/typography`](<../app/(admin)/utilities/typography/page.tsx>) | Heading levels, font weights, text transforms, body, and small text. |
| Vertical Align | [`/utilities/vertical-align`](<../app/(admin)/utilities/vertical-align/page.tsx>) | Vertical alignment for inline elements and table cells. |
| Visibility | [`/utilities/visibility`](<../app/(admin)/utilities/visibility/page.tsx>) | Examples comparing visible and invisible elements and their layout space. |

## Reusable UI components

| Purpose | Components |
| --- | --- |
| Forms and actions | Button, Field, Input, Select, Textarea, Checkbox |
| Content and identity | Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter, Avatar, Badge, LogoMark |
| Data display | AdvancedTable, IconGrid, GradientCard, CreditCard, AnimatedCounter |
| Progress and feedback | AnimatedProgress, CircularProgress, EmptyState, Skeleton, SkeletonCard, SkeletonTable |

The shared layout components are Sidebar, Header, UserMenu, Breadcrumb, PageHeader, Footer, BrandCredit, and AuthBrand. The shared providers supply sidebar state, themes, and toast notifications.

## Source map

- [Sidebar groups and screen names](../config/navigation.ts)
- [Site branding and demo identity](../config/site.ts)
- [Admin layout](<../app/(admin)/layout.tsx>) and [authentication layout](<../app/(auth)/layout.tsx>)
- [Shared UI components](../components/ui/) and [layout components](../components/layout/)
- [Theme tokens and motion](../app/globals.css) and [chart styling](../lib/chart-theme.ts)
- [Shared mock data](../data/)
