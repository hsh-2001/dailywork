---
name: next-ui-design
description: Design or improve user interfaces in existing Next.js applications, including responsive layouts, forms, navigation, and localized UI. Use the project's established components and conventions.
---

# Next.js UI Design

Design and implement clear, cohesive, responsive product interfaces in the project's existing Next.js application. This project uses Ant Design for UI components and Tailwind CSS for layout and styling. Improve the requested surface while preserving working behavior and the application's visual identity.

## Inspect Before Editing

- Read applicable `AGENTS.md` files and follow repository-specific instructions.
- Inspect the target route, its shared components, theme, styling, state, and data flow before making changes.
- Reuse installed dependencies and established patterns. This project uses Ant Design for interactive and presentation components, and Tailwind CSS for page layout, spacing, responsive behavior, and app-specific styling. Do not add a competing UI or localization library when the project already has a suitable solution.
- When repository instructions call out framework-version changes, read the relevant installed documentation before using those APIs. For Next.js, use `node_modules/next/dist/docs/` resolved from the project that owns the route.
- Keep API contracts, persistence formats, authentication, and business rules unchanged unless the request includes them.

## Design and Implementation

- Use Ant Design for controls and common presentation components such as selects, inputs, buttons, cards, alerts, tags, dialogs, and state indicators. Use Tailwind CSS to arrange and style the surrounding page layout, spacing, and responsive behavior.
- Avoid rebuilding a control with custom HTML/CSS when the existing library provides it. Do not mix competing implementations of the same control without a concrete need.
- Establish hierarchy with spacing, restrained typography, and clear actions. Avoid excess cards, borders, shadows, gradients, animation, and oversized controls.
- Design mobile layouts intentionally. Check narrow phones, tablet, and desktop for readable content, usable touch targets, keyboard access, and horizontal overflow.
- Use semantic elements, visible focus, accessible names, and sufficient contrast. Do not rely on color alone to communicate state.
- Make loading, empty, error, success, disabled, and destructive states clear where the feature has them. Provide a useful retry or next action when appropriate.
- Keep changes scoped. Prefer a small reusable component when a pattern is shared; avoid abstractions for one-off UI.
- Preserve reduced-motion preferences and avoid client rendering or state that the interaction does not need.

## Localization

When adding or improving language support:

- First find the project's current locale storage, translation catalog, selector, and UI-library locale configuration. Extend that system rather than creating a parallel one.
- Translate interface text consistently across the requested experience, including navigation, page headings, forms, placeholders, validation, notifications, empty/error states, and accessible labels. Do not stop after translating only the first screen if the request covers the application.
- Keep user-created content, identifiers, and values intact. Translate labels around dynamic values with interpolation or composition that remains grammatically sensible in each language.
- Make the language control match the project's component library and existing header patterns. Keep it keyboard accessible and ensure the selected value persists using the app's established preference mechanism.
- Update the document language and supported component-library locales when the selected language changes. Check date, number, and calendar formatting where the UI presents them.
- Provide a clear fallback for missing translations and keep the source language complete. Do not silently present untranslated strings as completed localization.

## Workflow

1. Identify the requested UI surface and the existing conventions it shares.
2. Note the specific usability or visual issues the request addresses.
3. Implement the smallest cohesive change using existing components and data flow.
4. Review the result at mobile and desktop widths, including keyboard/focus and relevant UI states.
5. Remove unused imports and accidental style or behavior changes. Report what changed and any material coverage gaps.

Do not redesign unrelated screens merely because a broader redesign is possible.
