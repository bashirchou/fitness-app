# mobile/Components/ui: the building blocks

Everything is in `index.tsx`. These are the small reusable pieces every screen is made from, so the
whole app looks consistent and a change in one place changes everywhere. Colours come from `../../theme.ts`.

| Piece | What it is | Notable options |
|---|---|---|
| `Txt` | Text that already uses the pixel font and white colour | any normal text style |
| `Triangle` | A small arrow drawn with CSS borders | `dir` is `left`, `right` or `down`; `size`, `color` |
| `Screen` | The page layout: red banner on top, big centred title, dark body | `title`, `onBack` (shows the back arrow), `right` (something in the banner), `banner` (height), `scroll`, `footer` |
| `Button` | The standard button | `label`, `onPress`, `variant` (`light`, `dark`, `red`), `loading`, `disabled`, `size` |
| `BannerButton` | A dark button sized for the red banner (like `+ new`) | `label`, `onPress` |
| `Field` | Label + text box + optional red error text | `value`, `onChangeText`, `secure` (password), `keyboardType`, `error`, `editable`, `maxLength` |
| `PickerField` | Looks like a `Field` but opens something when tapped (a dropdown or the calendar) | `value`, `onPress`, `dropdown` (shows a down arrow) |
| `FilterChips` | A row of pill buttons, one selected (red) | `options`, `selected`, `onSelect` |
| `SegmentedControl` | Two or more equal-width choices, one selected | `options`, `selected`, `onSelect` |
| `Avatar` | A circle with a profile picture, or a grey person shape if there is none | `uri`, `size` |
| `Divider` | A thin dark line | none |
| `CalendarIcon` | The little calendar picture, drawn from boxes (no image file) | none |
| `CameraIcon` | The little camera for the "change photo" badge, drawn from boxes | `size` |
| `BottomNav` | The bar on the Logs screen: calendar button left, page label in the middle, `<` `>` right | `onCalendarPress`, `onPrev`, `onNext`, `pageLabel`, `prevDisabled`, `nextDisabled` |
| `Status` | Shows "loading...", a red error, or an "empty" message, or nothing when there is content | `loading`, `error`, `empty`, `emptyText` |

## Two things worth knowing
- **`Screen` is the only place the banner and title are drawn.** The content is centred and limited to 560 px
  wide, so on a big monitor it still looks like a phone.
- Buttons, chips and fields have accessibility labels. That is how the automated browser tests found them
  and how screen readers will read them.
