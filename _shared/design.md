# Bemki design system

Read this before designing or building any Bemki screen, whether in Figma or in code.

- **Figma:** https://www.figma.com/design/lQ7z6hPTvsx8DR7nIqjtTr. Finished sections are on "🚀 Implemented", new ones start on "🔎 Under Review".
- **Page layout:** student sections go down the left column, teacher sections down the right (x 6400). Put a new section in the column of the person who sees it.
- **Each section** has a "Flow, motion and haptics" panel (haptics were dropped, so ignore those notes) and a "Not drawn" list for states described in words.
- **Shared Figma components:** page "🧱 Components" (icons, logo, index card, card stack, slide thumbnail, screen parts).
- **Tokens in Figma:** the local variable collection "Bemki", the text styles and the effect styles. Never hard-code a value that has a token.
- **Tokens in code:** `src/theme/tokens.ts`, `src/theme/theme.ts` (the Mantine theme) and `src/app/globals.css`.

## How to design a screen

1. Load the `unslop` skill and follow it. Write its five-line direction for the screen, starting from the direction below.
2. Build in the style of **Mantine** (the React component library), themed with the Bemki tokens. Don't mix in shadcn/ui, MUI or other library patterns.
3. Design one screen at a time, at three sizes: **phone 375**, **tablet 834** and **desktop 1440**.
4. Reuse the components on "🧱 Components" and the [shared parts](#shared-parts) in code. If a pattern repeats, make it a component.

## Direction

- **Product:** a private app that turns language lessons (PT-BR typed in by the teacher, Bemba from Preply screenshots) into flashcards the student approves and sends to Anki, plus homework and class times.
- **Character:** calm, tidy, a little warm.
- **World:** a study desk after class: paper, index cards, pencil notes.
- **Idea:** index cards you can handle. Work is done where it is shown: approve or skip a card from the dashboard, tick homework off in its row, mark a draft ready from its card. A result shows at once, and a toast offers Undo.
- **Moments:** one rich element per screen, taken from the product itself. On the dashboard it is the pile of index cards beside the "cards waiting" count. Everything around it stays quiet.
- **Signature:** an index card's ruled header line, a 1.5 px `accent` rule under the card's header. Use it only where a flashcard appears.

## One class at a time

- A student picks a class in the header, and every page, count and search result is for that class only. The bell is the exception: it shows news from every class.
- The choice is kept in a cookie and checked against the student's courses on the server (`classScope` in `src/lib/services/classes.ts`). Pages use its `courseIds` and never read the cookie themselves.
- A link to something in the other class switches class by itself, so the tint always matches what is on screen.
- The switcher shows the flag and the teacher's first name. A class whose teacher has no account uses `course.teacher_name`, set in Settings, or else the language.
- Teachers see all their courses, with no switcher and no tint.
- Capture is only for Chibemba. In Portuguese it explains why and offers to switch.

### Naming the language

- Flags, 🇧🇷 (Portuguese) and 🇿🇲 (Chibemba), appear only on the switcher, its menu, index cards and notifications. Elsewhere the class already says the language.
- Where the language has to be named, as in headings and form labels, write the full name: Portuguese or Chibemba, never "PT-BR" or "Bemba".
- Anki deck names such as `PT-BR::Vocab` are identifiers, so leave them as they are.

## Tokens

### Colour

| Token | Value | Use |
|---|---|---|
| `brand` | `#EE9475` | The logo only. Coral in both Student and Teacher modes. |
| `accent` | `#EE9475` | Filled buttons, the unread indicator, the newest timeline bullet. Never text on a light background. |
| `accent-strong` | `#A9583B` | Accent text and icons: links (Anchor), light-button labels, active nav label. |
| `accent-soft` | `#FBE6DD` | Active NavLink background and light-button background. |
| `ink` | `#2B2622` | Body text and icons, and the text on `accent` fills. |
| `ink-muted` | `#6B625A` | Secondary text, descriptions, meta, inactive icons. |
| `ink-subtle` | `#A1978E` | Placeholders, disabled. Not for body text. |
| `line` | `#E7E0D6` | Borders, dividers, timeline line. |
| `paper` | `#FAF7F2` | Page background. Never pure white. |
| `surface` | `#FFFDF9` | Paper (cards), header, navbar, inputs. |
| `sunken` | `#F1ECE4` | Trays, neutral badges, image wells. |
| `error` / `success` | `#A8473C` / `#5B7A56` | Only when there's a real error or success state. |

- There is one accent per view.
- No gradients, glows, coloured shadows or dark mode.

### Teacher accent

Teacher view uses its own accent so teacher and student screens are never confused. The "Bemki" variable collection has two modes: **Student** (the values above) and **Teacher**, which swaps only the accent trio: `accent` `#8DB39B`, `accent-strong` `#4A6E57`, `accent-soft` `#E2EEE5`. `brand` doesn't change, so the logo stays coral. In Figma, set the Teacher mode on any frame the teacher sees. In code, `bemkiTheme(mode)` swaps the `bemki` palette.

### Class tint

Each class changes four tokens in the student view. The accent and text colours stay the same. Neither tint is green, because green means teacher. The values are in `src/theme/tokens.ts` and repeated in `src/app/globals.css`, which applies them, so change both.

| Token | Portuguese | Chibemba |
|---|---|---|
| `paper` | `#F1F5F8` | `#FBF5EA` |
| `surface` | `#FCFDFE` | `#FFFDF8` |
| `sunken` | `#E3EAF0` | `#F5ECDB` |
| `line` | `#D8E1E8` | `#EBE0CC` |

### Type: Nunito Sans

Use two weights, Regular and SemiBold. Hierarchy comes from size and colour, not weight. Write everything in sentence case: no uppercase labels and no letter-spaced caps.

| Style | Size / line height | Weight | Use |
|---|---|---|---|
| Title | 28 / 36 | SemiBold | Page title on tablet and desktop |
| Heading | 20 / 28 | SemiBold | Page title on phone; secondary figures |
| Subheading | 17 / 24 | SemiBold | Card titles |
| Body | 16 / 24 | Regular | List item titles, body text |
| Body Strong | 16 / 24 | SemiBold | Rare emphasis |
| Small | 14 / 20 | Regular | Descriptions, meta, nav labels |
| Small Strong | 14 / 20 | SemiBold | Buttons, active nav label, row labels |
| Caption | 12 / 16 | Regular | Badges, counts |
| Figure Large | 72 / 76, −3% | SemiBold | The single key number on a screen, tablet and desktop |
| Figure | 44 / 48, −2% | SemiBold | The same number on a phone |

### Space, radius and depth

- **Spacing:** a 4 px grid, using the steps 4, 8, 12, 16, 20, 24, 32, 40, 48 and 64. Space inside a group is smaller than space between groups.
- **Radius:** cards on the page and sheets use 16, trays (the `sunken` area that holds index cards) and menus 12, controls 8 (Mantine `radius="md"`), index cards and thumbnails 6. Badges and avatars are full pills.
- **Borders:** cards on the page have none. Index cards and inputs have a 1 px `line` border.
- **Icons:** Lucide, 20 px (16 inside buttons and small meta, 18 in ActionIcons), 1.5 px stroke. They take the colour of their text role.

| Shadow | Value | Use |
|---|---|---|
| Raised | `0 1px 2px` ink at 6% | Cards on the page |
| Float | `0 8px 24px` ink at 10% | Menus and things lying on the desk |
| Lifted | `--bemki-lifted` in `src/app/globals.css` | The top index card and sheets |

## Mantine patterns

| Need | Mantine pattern | Bemki styling |
|---|---|---|
| App frame | `AppShell` with header and navbar | Header is 60 high (56 on tablet and phone), `surface`, with a bottom `line` border. The navbar is 248 wide, `surface`, with a right border, and only shows on desktop. Tablet and phone use a menu button that opens a `Drawer`. |
| Header contents | Logo, class switcher (students), search, `ActionIcon` (bell), `Avatar` | Search is a 280 × 36 box on desktop, reading "Search lessons, cards, homework", an icon on tablet and absent on phone. The bell carries an `Indicator` (an `accent` pill with an `ink` count). |
| Navigation | `NavLink` | 40 high, padding 12, radius 8, 20 px icon. Active: `accent-soft` fill with an `accent-strong` label and icon. Counts are Caption `ink-muted` numbers on the right. Feedback and Settings sit at the bottom of the navbar. |
| Main area | `AppShell.Main` | Padding 32 on desktop, 24 on tablet, 12 on phone. Content is at most 1200 wide. |
| Card | `Paper`, through `Section` | Radius 16, "Raised", no border. Padding 24 (16 on phone), gap 20. The header row is a title (Subheading) over a description (Small, `ink-muted`), with an optional `Anchor` on the right. |
| Primary action | `Button` variant `filled` | `accent` fill with `ink` text, height 40, padding 16. **One per screen.** |
| Secondary action | `Button` variant `light` | `accent-soft` fill with `accent-strong` text. |
| Quiet action | `Button` variant `subtle` | No fill, `ink` text. |
| Link | `Anchor` | `accent-strong`, Small Strong. |
| Labels | `Badge` | A pill, 24 high. The `light` variant is `sunken` with `ink` text, and `outline` is `line` with `ink-muted` text. Sentence case. |
| Status | `Badge` with a leading mark (`StatusBadge`; `status badge` on 🧱 Components) | One pill per status, never plain text. **Pending** (In progress, Unreviewed): `accent-soft` fill, 8 px `accent` dot, `accent-strong` label. **Finished** (Done, Reviewed): `sunken` fill, 12 px `success` check, `ink` label. **Not started:** `line` outline, hollow `ink-subtle` ring, `ink-muted` label. Lessons have only two statuses, Unreviewed and Reviewed. |
| History by date | `LessonTimeline`, in the style of `Timeline` | 16 px bullets with a 2 px `line` connector. The newest bullet is filled `accent`, the rest are hollow with a `line` border. |
| Grids | CSS grid, `SimpleGrid` or `Group` | See the layout below. |

## Shared parts

| Part | File | Use |
|---|---|---|
| Card pile | `src/components/pile/` | Any stack of cards to go through: dashboard, inbox, drafts, studio preview |
| Section | `src/components/Section.tsx` | A card with a title, a description and a link |
| Sheet | `src/components/Sheet.tsx` | Every panel over the page |
| Toast | `src/components/toast.tsx` | Every message after an action, one at a time |
| Rolling count | `src/components/Roll.tsx` | A figure that changes while you watch |
| File row, problem line | `src/components/FileRow.tsx`, `Problem.tsx` | Attachments, and what went wrong with them |
| Page message | `src/components/PageMessage.tsx` | Not found, error and used-link pages |

## Layout

- **Desktop (1440):** header plus navbar. Rows can mix widths, for example a wide card next to a narrower list.
- **Tablet (834):** no navbar, a menu button instead. The hero spans the full width, and two half-width cards can sit side by side.
- **Phone (375):** a single column. The page title uses Heading. The two main actions of a card are 48 px high and half the width each.
- **Page header:** the title is the context (on the dashboard, the date, such as "Tuesday, 23 December"), never a greeting. Under it goes one muted line saying what needs attention.
- **Panels:** `Sheet` is centred from tablet up. On a phone it comes from the bottom, and pulling it down closes it. New lesson, homework, bulk paste and feedback are sheets, not pages.
- **Lists:** grouped and labelled by what they hold: lessons by date, cards by status, homework by due date. Several facts about an item go on one line with commas, not dots or icons.
- **Forms:** hints and errors sit under their field. Errors belong to the field that caused them. Required fields have no asterisk.
- **Empty states:** calm and helpful, with one line of text and the action to take. No illustrations.

## Motion and feedback

Motion only shows where something went. Small changes such as hovers take 150–200 ms, ease-out. Movement uses one spring (stiffness 260, damping 26, mass 1), which is `--bemki-spring` over 380 ms in `src/app/globals.css`. The drag maths is in `src/lib/motion.ts`. There is no animation library.

| Moment | What happens | Time |
|---|---|---|
| Drag a card | Follows the finger, tilts up to 6 degrees | |
| Approve, mark ready | Card leaves to the right, the next one straightens, the count rolls | 380 ms |
| Skip | Card slides under the pile | 380 ms |
| Undo | Card comes back the same way | 380 ms |
| Tick homework | Ring fills, check draws, status changes | 240 ms |
| Switch class | Menu closes, then tint and content crossfade. The header stays still | 240 ms |
| Export | Card edges sweep out, then the count drops to 0 | 400 ms |
| Add an item in the studio | The card lifts off the pile and the form clears for the next one | 380 ms |

- **Reduced motion:** movement becomes a 120 ms crossfade.
- **Saving:** approve, tick and mark ready save straight away. The toast stays 4 seconds, longer while hovered or focused. If saving fails, the change is taken back and the toast offers "Try again".
- **Undo can be refused.** A card that has been exported stays exported, and a teacher can't take back an item whose card the student has approved. The toast says so.

## Copy

- Stay model agnostic: never name an AI product or model in the interface. Say "your AI tool" or describe the step instead.
- Use plain, specific labels: "Review cards", "Download batch", "Export CSV". No exclamation marks, no periods on labels and buttons, and no hype.
- Mock data looks real, with plausible dates, PT-BR and Bemba words, and counts that add up.
- Every user-facing string needs English and Portuguese versions (see [rules.md](rules.md)).

## Where the app differs from the drawings

These are deliberate. Don't "fix" them to match Figma.

- **Calendar, teacher:** the Google and Apple steps stay on the page, though they aren't drawn.
- **Homework:** a student who is also an admin finds Delete in the Edit sheet, a teacher finds it in the header. After handing in, the button says "Hand in again".
- **Settings:** the switch that turns a course's calendar on or off stays.
- **Studio on a phone:** "Mark all ready" and the paste sheet's type field stay.
- **Search:** teachers find lesson items instead of cards. Students never see drafts. There is no search box on a phone.
