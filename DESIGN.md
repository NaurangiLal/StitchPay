# Stitch Design System - Merchant Insights & Loyalty Hub

This design system is extracted directly from the Stitch project `"Merchant Insights & Loyalty Hub"` (Project ID: `3526093315964433173`).

---

## Brand & Style
The design system is engineered for B2B SaaS efficiency, specifically targeting merchant operations and loyalty management. The aesthetic balances the rigor of financial software with the accessibility of a modern productivity tool.

The visual style is **Corporate Modern with a Soft Edge**. It prioritizes clarity and high data density without overwhelming the user. By utilizing expansive white space, a constrained color palette, and subtle depth, the UI fosters an environment of professional trust and operational calm. The interface avoids decorative flourishes, ensuring that every element serves a functional purpose for busy shop owners who need to scan metrics and manage customers at speed.

---

## Colors

The palette is anchored by **Teal 600 (#0D9488)** as the primary action color, chosen for its balance of vibrancy and stability. **Professional Blue (#0284C7)** is reserved for information-heavy components, such as charts and secondary links, to signal trust and financial precision.

### Named Color Palette
- **Background / Surface**:
  - `background`: `#f8f9ff` (Soft grayish blue background)
  - `on-background`: `#0b1c30`
  - `surface`: `#f8f9ff`
  - `surface-dim`: `#cbdbf5`
  - `surface-bright`: `#f8f9ff`
  - `surface-container-lowest`: `#ffffff` (Main card backgrounds, panels)
  - `surface-container-low`: `#eff4ff`
  - `surface-container`: `#e5eeff`
  - `surface-container-high`: `#dce9ff`
  - `surface-container-highest`: `#d3e4fe`
  - `on-surface`: `#0b1c30`
  - `on-surface-variant`: `#3d4947`
  - `inverse-surface`: `#213145`
  - `inverse-on-surface`: `#eaf1ff`

- **Primary**:
  - `primary`: `#00685f` (Alternative dark teal) / Custom primary override: `#0d9488` (Teal 600)
  - `on-primary`: `#ffffff`
  - `primary-container`: `#008378`
  - `on-primary-container`: `#f4fffc`
  - `inverse-primary`: `#6bd8cb`

- **Secondary**:
  - `secondary`: `#006398`
  - `on-secondary`: `#ffffff`
  - `secondary-container`: `#5bb8fe`
  - `on-secondary-container`: `#00476e`

- **Tertiary**:
  - `tertiary`: `#924628`
  - `on-tertiary`: `#ffffff`
  - `tertiary-container`: `#b05e3d`
  - `on-tertiary-container`: `#fffbff`

- **Error**:
  - `error`: `#ba1a1a`
  - `on-error`: `#ffffff`
  - `error-container`: `#ffdad6`
  - `on-error-container`: `#93000a`

- **Feedback & Outline**:
  - `outline`: `#6d7a77`
  - `outline-variant`: `#bcc9c6`

---

## Typography

Utilizes a dual-sans-serif stack to maximize legibility and technical precision:
- **Headlines & Labels**: **Geist Sans** (Clean, modern, technical "developer-grade" feel)
- **Body Text**: **Inter** (Excellent readability in high-density data environments)

### Text Styles
- **headline-lg**: Geist | `30px` / `1.875rem` | SemiBold (600) | Line height: `38px` | Letter spacing: `-0.02em`
- **headline-lg-mobile**: Geist | `24px` / `1.5rem` | SemiBold (600) | Line height: `32px` | Letter spacing: `-0.01em`
- **headline-md**: Geist | `20px` / `1.25rem` | SemiBold (600) | Line height: `28px` | Letter spacing: `-0.01em`
- **body-lg**: Inter | `16px` / `1rem` | Regular (400) | Line height: `24px`
- **body-md**: Inter | `14px` / `0.875rem` | Regular (400) | Line height: `20px`
- **label-md**: Geist | `14px` / `0.875rem` | Medium (500) | Line height: `20px`
- **label-sm**: Geist | `12px` / `0.75rem` | Medium (500) | Line height: `16px` | Letter spacing: `0.02em`

### Numbers
- Use **tabular figures** (monospaced numbers) within data tables and dashboards to ensure easy vertical scanning of currency and loyalty points.

---

## Spacing & Rhythm

Follows an 8px linear scale with a 4px half-step for tight component internals (e.g. icon-to-text spacing).
- `base`: `4px`
- `stack-sm`: `8px` (gap-2)
- `stack-md`: `16px` (gap-4)
- `stack-lg`: `24px` (gap-6)
- `gutter`: `24px`
- `container-max`: `1440px`

### Responsive Grid Margins
- **Desktop**: 32px side margins, 24px gutters.
- **Tablet**: 24px side margins, 16px gutters.
- **Mobile**: 16px side margins, 12px gutters. Cards stack vertically.

---

## Elevation & Depth

Achieved through a combination of tonal layers and ambient shadows.
- **Shadows (Soft-Focus Approach)**:
  - Primary cards use a two-step shadow: a tight 2px blur for definition and a wide 12px blur at 5% opacity for lift.
- **Layout Planes**:
  - **Level 0 (Background)**: `#f8f9ff` (or `#f8fafc`)
  - **Level 1 (Cards/Content)**: `#ffffff` with 1px border (`#e2e8f0` or outline-variant `#bcc9c6`)
  - **Level 2 (Modals/Popovers)**: `#ffffff` with `shadow-md` and no border.

---

## Shapes & Radii

Rounded shape language with an 8px base radius:
- `sm`: `0.25rem` (4px)
- `DEFAULT`: `0.5rem` (8px) - used for buttons, inputs
- `md`: `0.75rem` (12px) - used for card containers, list items
- `lg`: `1.0rem` (16px) - used for larger widgets, dashboard panels
- `xl`: `1.5rem` (24px)
- `full`: `9999px` - used for status badges, pills, loyalty chips

---

## Component Specifications

1. **Buttons**:
   - Primary: Solid Teal fill with white text.
   - Secondary: Teal outline or light gray ghost style.
   - Active state: Subtle scale-down (98%) for tactile feedback.
2. **Cards**:
   - 1px border in `#e2e8f0` (or `#bcc9c6`), soft ambient shadow.
   - Headers within cards should be separated by a light horizontal rule.
3. **Data Tables**:
   - "Zebra-stripeless" design. Thin 1px bottom borders for rows.
   - Highlight rows on hover with a `#f1f5f9` (or `surface-container-low`) background.
4. **Inputs**:
   - Height: 40px. White background. 1px border.
   - Focus: Border transitions to Primary Teal with a subtle 3px outer glow (ring) at 10% opacity.
5. **Charts**:
   - Custom-tinted palette: primary series in Teal, secondary in Blue, tertiary in muted Slate.
   - Rounded ends on bar charts and smooth interpolation (monotone) on line graphs.
6. **Loyalty Chips**:
   - High-contrast text on low-saturation background tints. E.g. Gold status uses a soft wheat background with dark bronze text.
