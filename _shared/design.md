# Bemki design system

Read this before designing or building any Bemki screen, whether in Figma or in code. It extends the Design section of `PLAN.md` (local only), and where the two differ, this file wins.

- **Reference design:** the dashboard in Figma, section "Dashboard — Mantine (chosen direction)" on the page "🔎 Under Review": https://www.figma.com/design/r6Nk7uvYCYXdjOH7PqTnps/Bemki---V1-UI?node-id=8-979
- **Page layout:** "🔎 Under Review" has two columns. Student screens (Student mode, plus admin and shared screens) are on the left at x 0. Teacher screens (Teacher mode) are on the right at x 5100. Put a new section in the column of the person who sees it.
- **Shared Figma components:** page "🧱 Components" (icons, logo, index card, card stack, slide thumbnail).
- **Tokens in Figma:** the local variable collection "Bemki", the text styles and the effect styles "Float" and "Raised". Never hard-code a value that has a token.

## How to design a screen

1. Load the `unslop` skill and follow it. Write its five-line direction for the screen, starting from the direction below.
2. Build in the style of **Mantine** (the React component library), themed with the Bemki tokens. Don't mix in shadcn/ui, MUI or other library patterns.
3. Design one screen at a time, at three sizes: **phone 375**, **tablet 834** and **desktop 1440**.
4. Reuse the components on "🧱 Components". If a pattern repeats, make it a component.

## Direction

- **Product:** a private app that turns language lessons (PT-BR typed in by the teacher, Bemba from Preply screenshots) into flashcards the student approves and sends to Anki, plus homework and class times.
- **Character:** calm, tidy, a little warm.
- **World:** a study desk after class: paper, index cards, pencil notes.
- **Moments:** one rich element per screen, taken from the product itself. On the dashboard it is the stack of index cards behind the "cards waiting" count. Everything around it stays quiet.
- **Signature:** an index card's ruled header line, a 1.5 px `accent` rule under the card's header. Use it only where a flashcard appears.

## Tokens

### Colour

| Token | Value | Use |
|---|---|---|
| `brand` | `#EE9475` | The logo only. Coral in both Student and Teacher modes. |
| `accent` | `#EE9475` | Filled buttons, active nav, the unread indicator, the newest timeline bullet. Never text on a light background. |
| `accent-strong` | `#A9583B` | Accent text and icons: links (Anchor), light-button labels, active nav label. |
| `accent-soft` | `#FBE6DD` | Active NavLink background and light-button background. |
| `ink` | `#2B2622` | Body text and icons, and the text on `accent` fills. |
| `ink-muted` | `#6B625A` | Secondary text, descriptions, meta, inactive icons. |
| `ink-subtle` | `#A1978E` | Placeholders, chevrons, disabled. Not for body text. |
| `line` | `#E7E0D6` | Borders, dividers, timeline line. |
| `paper` | `#FAF7F2` | Page background. Never pure white. |
| `surface` | `#FFFDF9` | Paper (cards), header, navbar, inputs. |
| `sunken` | `#F1ECE4` | ThemeIcon, neutral badges, image wells. |
| `error` / `success` | `#A8473C` / `#5B7A56` | Only when there's a real error or success state. |

- There is one accent per view. Course labels are neutral badges, never two colours.
- In tight spots, use the flag emoji 🇧🇷 (Portuguese) and 🇿🇲 (Chibemba), never "PT-BR" or "Bemba". Tight spots are course pills, segmented filters, the index card header and compact counts such as "🇧🇷 38, 🇿🇲 14". Where there is room, as in headings and form labels, write the full name: Portuguese or Chibemba. Anki deck names such as `PT-BR::Vocab` are identifiers, so leave them as they are.
- **Teacher view uses its own accent** so teacher and student screens are never confused. The "Bemki" variable collection has two modes: **Student** (the values above) and **Teacher**, which swaps only the accent trio: `accent` `#8DB39B`, `accent-strong` `#4A6E57`, `accent-soft` `#E2EEE5`. Every other token is shared, including `brand`, so the logo stays coral in teacher view. In Figma, set the Teacher mode on any frame the teacher sees. In code, swap the `bemki` palette for the teacher role.
- No gradients, glows, coloured shadows or dark mode.

### Type: Nunito Sans

Use two weights, Regular and SemiBold. Hierarchy comes from size and colour, not weight. Write everything in sentence case: no uppercase labels and no letter-spaced caps. Mantine badges are uppercase by default, so override that.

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
| Figure | 44 / 48, −2% | SemiBold | The single key number on a screen |

### Space, radius and depth

- **Spacing:** a 4 px grid, using the steps 4, 8, 12, 16, 20, 24, 32, 40, 48 and 64. Space inside a group is smaller than space between groups.
- **Radius:** controls and Paper use 8 (Mantine `radius="md"`), badges and avatars are full pills, and index cards and thumbnails use 6.
- **Depth:** Paper gets a 1 px `line` border plus "Raised" (`0 1px 2px` ink at 6%). Floating things (menus, sheets, the index card) get "Float" (`0 8px 24px` ink at 10%).
- **Icons:** Lucide, 20 px (16 inside buttons and small meta, 18 in ActionIcons and ThemeIcons), 1.5 px stroke. They take the colour of their text role.
- **Motion:** 150–200 ms, ease-out, only to show where something went.

## Mantine patterns

| Need | Mantine pattern | Bemki styling |
|---|---|---|
| App frame | `AppShell` with header and navbar | Header is 60 high, `surface`, with a bottom `line` border. The navbar is 260 wide, `surface`, with a right border, and only shows on desktop. Tablet and phone use a `Burger` in the header. |
| Header contents | Logo lockup, spacer, `Spotlight` trigger, `ActionIcon` (bell), `Avatar` | The Spotlight trigger is 280 × 36, reads "Search lessons, cards, homework", and only shows on desktop. Tablet shows a search ActionIcon instead. The bell carries an `Indicator` (an `accent` pill with an `ink` count). |
| Navigation | `NavLink` | 40 high, padding 12, radius 8, 20 px icon. Active: `accent-soft` fill with an `accent-strong` label and icon. Counts are a neutral pill `Badge` on the right. Settings sits in a navbar footer above a top border. |
| Main area | `AppShell.Main` | Padding 32 on desktop, 24 on tablet, 16 on phone. |
| Card | `Paper withBorder` | Radius 8, padding 20 (16 on phone), gap 20. The header row has a `ThemeIcon` (36, `sunken`, `ink-muted` icon), then the title (Subheading) over a description (Small, `ink-muted`), with an optional `Anchor` on the right. |
| Primary action | `Button` variant `filled` | `accent` fill with `ink` text, height 36, padding 18. **One per screen.** |
| Secondary action | `Button` variant `light` | `accent-soft` fill with `accent-strong` text. |
| Quiet action | `Button` variant `subtle` | No fill, `ink` text. |
| Link | `Anchor` | `accent-strong`, Small Strong. |
| Labels | `Badge` | A pill. The `light` variant is `sunken` with `ink` text, and `outline` is `line` with `ink-muted` text. Sentence case. |
| Status | `Badge` with a leading mark (component `status badge` on 🧱 Components) | One pill per status, never plain text. **Pending** (In progress, Unreviewed): `accent-soft` fill, 8 px `accent` dot, `accent-strong` label. **Finished** (Done, Reviewed): `sunken` fill, 12 px `success` check, `ink` label. **Not started:** `line` outline, hollow `ink-subtle` ring, `ink-muted` label. Lessons have only two statuses, Unreviewed and Reviewed. |
| History by date | `Timeline` | 20 px bullets with a 2 px `line` connector. The newest bullet is filled `accent`, the rest are `surface` with a `line` border. |
| Grids | `SimpleGrid` / `Group` | See the layout below. |

## Layout

- **Desktop (1440):** header plus navbar. Rows can mix widths, for example the hero at about 62% next to a narrower list. Cards in a row share one height, with their actions pinned to the bottom.
- **Tablet (834):** no navbar, a Burger instead. The hero spans the full width, and two half-width cards can sit side by side.
- **Phone (375):** a single column. The page title uses Heading, and the moment moves above the text in its card.
- **Page header:** the title is the context (on the dashboard, the date, such as "Tuesday, 23 December"), never a greeting. Under it goes one muted line saying what needs attention.
- Lists are grouped and labelled the way the plan organises things: lessons by date, cards by status, homework by due date.

## Copy

- Stay model agnostic: never name an AI product or model in the interface. Say "your AI tool" or describe the step instead.
- A meta line with several facts (due date, who set it, hand-in) is split into items, each with its own 16 px icon. The key fact gets Small Strong `ink`, the rest Small `ink-muted`.
- Use plain, specific labels: "Review cards", "Download batch", "Export CSV". No exclamation marks, no periods on labels and buttons, and no hype.
- Mock data looks real, with plausible dates, PT-BR and Bemba words, and counts that add up.
- Every user-facing string needs English and Portuguese versions (see `_shared/rules.md` once it exists).

## Starting point for the code theme

This mirrors the Figma tokens. Check it against the installed Mantine version's docs before using it.

```ts
import { createTheme, Badge, Button } from '@mantine/core';

export const theme = createTheme({
  fontFamily: 'Nunito Sans, sans-serif',
  headings: { fontFamily: 'Nunito Sans, sans-serif', fontWeight: '600' },
  primaryColor: 'bemki',
  // 10 shades around #EE9475. Index 5 is the accent itself; tune the others.
  colors: {
    bemki: ['#FDF4F0', '#FBE6DD', '#F8D3C3', '#F4BDA6', '#F1A88D', '#EE9475', '#D97F61', '#C06A4D', '#A9583B', '#86452E'],
  },
  primaryShade: 5,
  defaultRadius: 'md',
  radius: { md: '8px' },
  black: '#2B2622',
  components: {
    Button: Button.extend({ defaultProps: { color: 'bemki' }, styles: { root: { color: '#2B2622' } } }),
    Badge: Badge.extend({ defaultProps: { radius: 'xl' }, styles: { root: { textTransform: 'none' } } }),
  },
});
// Body background: #FAF7F2 (paper). Paper/AppShell surfaces: #FFFDF9. Borders: #E7E0D6.
// Light and subtle Button variants should use accent-strong (#A9583B) for their label, not ink.
```
