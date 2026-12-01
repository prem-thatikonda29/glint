---
title: "Static: Next.js"
description: Use a Static cursor in a Next.js app with the App Router or Pages Router.
group: Static
order: 3
---

## Generate the files

```sh
npm install --save-dev {{pkg}}
npx cursor-static bold-arrow --variant light --out public/cursors
```

Files in `public/` are served from the site root, so the CSS is at `/cursors/bold-arrow-light.css`.

## App Router

Add the stylesheet in the root layout:

```tsx
// app/layout.tsx
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="stylesheet" href="/cursors/bold-arrow-light.css" />
      </head>
      <body>{children}</body>
    </html>
  );
}
```

Or put a single inlined CSS file (`--inline`) in `app/cursors/` and import it as a global stylesheet: `import './cursors/bold-arrow-light.css'` in `app/layout.tsx`.

## Pages Router

Import the inlined CSS in `pages/_app.tsx`, or add the `<link>` in `pages/_document.tsx`.

## Only some routes

Generate with a scope, for example `--scope ".marketing"`, and put `className="marketing"` on the wrapper of your marketing pages. Checkout, account and dashboard routes then keep the native cursor. See [Scoping](/docs/scoping/).
