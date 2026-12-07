# Rich text and images

**What this is.** The two standalone components of the package: `ExpRichTextComponent` (`<exp-rich-text>`), which
renders a rich text field (`ezxmltext`) of Exponential as Angular elements, and `ExpImageComponent`
(`<exp-image>`), which renders an `<img>` of an image alias. **When to use it.** On every page that shows a body,
an intro or an image of Exponential content.

They are the Angular counterparts of `RichText` and `ExpImage` of `@exponentialcms/react` and `@exponentialcms/vue`:
the same inputs, the same output, the same safety rules. Import them from the entry point
`@exponentialcms/angular/components`.

## Query what they need

```graphql
query ($id: Int) {
  node(id: $id) {
    name
    image { alt variations(aliases: ["i480", "i1200"]) { alias url width height } }
    body { xml links { urlId nodeId objectId href anchor } }
  }
}
```

`links` gives the addresses the server resolved for links into the site (Exponential 6.0.15 or later), with the
reader's rights: a link the reader may not follow comes back with `href: null` and renders as plain text.

## ExpRichTextComponent

```ts
import { Component, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import type { RichTextLink } from '@exponentialcms/richtext';
import { ExpRichTextComponent } from '@exponentialcms/angular/components';

@Component({
  selector: 'app-body',
  imports: [ExpRichTextComponent, NgTemplateOutlet],
  template: `
    <ng-template #link let-l let-content="content" let-nodes="nodes">
      <a class="internal" [attr.href]="l.href"><ng-container *ngTemplateOutlet="content; context: { $implicit: nodes }" /></a>
    </ng-template>
    <ng-template #embed let-e let-inline="inline">
      <app-embedded-object [id]="e.objectId" [size]="e.size" [inline]="inline" />
    </ng-template>
    <ng-template #custom let-name let-attributes="attributes" let-content="content" let-nodes="nodes">
      <aside [attr.class]="'tag-' + name"><ng-container *ngTemplateOutlet="content; context: { $implicit: nodes }" /></aside>
    </ng-template>
    <exp-rich-text [xml]="xml()" [links]="links()" [headingOffset]="1" [link]="link" [embed]="embed" [custom]="custom" />
  `,
})
export class BodyComponent {
  readonly xml = input<string | null>(null);
  readonly links = input<RichTextLink[] | null>(null);
}
```

| Input | Type | Default | What it does |
|---|---|---|---|
| `xml` | `string \| null \| undefined` | `null` | the stored XML of the field; empty renders nothing |
| `document` | `RichTextDocument` | none | a tree of `parseRichText()`; wins over `xml` |
| `links` | `RichTextLink[]` | none | the field's `links` from the GraphQL answer |
| `resolveLink` | `(link: LinkAttributes) => string \| null \| undefined` | none | your address for a link; `undefined` falls back to `links`, then to the link's own `href`; `null` renders the text without a link |
| `headingOffset` | `number` | `0` | added to every heading level, kept within h1 to h6 |
| `link` | `TemplateRef<ExpRichTextLinkContext>` | `<a>` | a link of yours (a router link); `$implicit` has `href`, `target`, `title` |
| `embed` | `TemplateRef<ExpRichTextEmbedContext>` | nothing | an embedded object; `$implicit` has its attributes (`objectId`, `nodeId`, `size` ...), `inline` |
| `custom` | `TemplateRef<ExpRichTextCustomContext>` | `<div data-custom>` / `<span data-custom>` | a custom tag; `$implicit` is its name, with `attributes`, `inline` |

The `link` and `custom` templates receive `content` (a template of the component) and `nodes` (what the link or tag
holds): render them with `<ng-container *ngTemplateOutlet="content; context: { $implicit: nodes }" />`.

What it renders: paragraphs (`<p>`, with `class="text-left|right|center|justify"` when aligned), headings, bold and
italic text, line breaks, anchors, lists, tables (with caption, `th`, `colspan` and `rowspan`), literal blocks (`<pre>`),
links, embeds and custom tags.

### Safety

- No HTML string is ever inserted: the template builds every element, and text is interpolated, so Angular escapes
  it. There is no `[innerHTML]` and no `bypassSecurityTrust*` anywhere in the component.
- Every link address passes `safeHref` of `@exponentialcms/richtext` (http, https, mailto, tel, a path or an anchor);
  anything else (`javascript:`, `data:`) renders the link's text without a link.
- `target="_blank"` links get `rel="noopener noreferrer"`.
- Your own templates are Angular templates too: what you bind in them is escaped and sanitized by Angular as usual.

## ExpImageComponent

```ts
import { Component, input } from '@angular/core';
import type { ImageValueLike } from '@exponentialcms/client';
import { ExpImageComponent } from '@exponentialcms/angular/components';

@Component({
  selector: 'app-hero',
  imports: [ExpImageComponent],
  template: `<exp-image [image]="image()" alias="i1200" [srcSetAliases]="['i480', 'i1200']" sizes="100vw" loading="eager" imageClass="hero" />`,
})
export class HeroComponent {
  readonly image = input<ImageValueLike | null>(null);
}
```

| Input | Type | Default | What it does |
|---|---|---|---|
| `image` | `ImageValueLike \| null` | `null` | the Image value of the query |
| `alias` | `string` | required | the alias for `src`, `width`, `height` |
| `srcSetAliases` | `string[]` | none | aliases for `srcset`, by width |
| `sizes` | `string` | none | the `sizes` attribute, used only with a `srcset` |
| `alt` | `string` | none | alternative text when the image has none (then `''`, decorative) |
| `loading` | `'lazy' \| 'eager'` | `'lazy'` | `eager` for an image above the fold |
| `imageClass` | `string` | none | the class of the `<img>` |

The `<img>` always has `decoding="async"`. It is built by `imageAttributes()` of `@exponentialcms/client`: only
`http:`, `https:` and paths on the site are kept as addresses, width and height only as positive integers, and a
`srcset` entry only when its address is safe and its width known. When the alias was not asked for, or its address
is not safe, the component renders nothing.

## How they ship

Both components are compiled by `ngc` in partial mode, Angular's format for libraries: your application's build
(the Angular CLI's linker) finishes them, so they work in AOT and JIT applications, server-rendered and in the
browser, with or without zone.js.

## In the other framework packages

The same pair exists as `RichText`/`ExpImage` in `@exponentialcms/react` and `ExpRichText`/`ExpImage` in
`@exponentialcms/vue`; the README of each framework package names its own.
