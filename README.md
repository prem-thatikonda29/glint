# Glint

Glint is a collection of static and animated website cursors. Static cursors use generated CSS and SVG; animated cursors add an optional JavaScript runtime.

The npm package is not published yet. Once published, install it with:

```sh
npm install cursor-library
```

## Static cursor

Generate CSS and SVG files into your site's public directory:

```sh
npx cursor-static bold-arrow --variant dark --scope '#hero' --out public/cursors
```

Load `/cursors/bold-arrow-dark.css` in the document head. Adjust the scope to an element on your page. See the site's Static guides for React and Next.js.

## Animated cursor

Start the cursor in the browser after the scoped element exists, and destroy it during cleanup:

```js
import { loadCursor } from 'cursor-library/animated';

const cursor = await loadCursor({ family: 'dot-ring', scope: '#hero' });
// On cleanup:
cursor?.destroy();
```

The loader returns `null` when the primary pointer or accessibility settings do not support it. In React and Next.js, coordinate asynchronous loads and cleanup; see the site's Animated guides.

## Accessibility

Custom cursors are progressive enhancement. Avoid checkout, forms, dashboards, and other task-critical interfaces. Test native cursor states, keyboard navigation, contrast and reduced motion; offer a way to use the default cursor. CSS inheritance and site styles can affect fallbacks.

## License

MIT; see LICENSE.
