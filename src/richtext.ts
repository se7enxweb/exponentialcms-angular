/**
 * ExpRichTextComponent: a rich text (`ezxmltext`) of Exponential as Angular elements, built by the template from the
 * tree of `@exponentialcms/richtext`. No HTML string is inserted anywhere (no `[innerHTML]`, no
 * `bypassSecurityTrust*`): text is interpolated, so Angular escapes it, and link addresses keep a safe scheme only.
 */

import { ChangeDetectionStrategy, Component, computed, input, type TemplateRef } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import {
  hrefFromLinks,
  parseRichText,
  safeHref,
  type Block,
  type EmbedAttributes,
  type Inline,
  type LinkAttributes,
  type RichTextDocument,
  type RichTextLink,
} from '@exponentialcms/richtext';

/**
 * The context of the `embed` template of `ExpRichTextComponent`: the attributes of the embedded object as
 * `$implicit`, and whether it sits inside a paragraph (`inline`).
 *
 * @example
 * ```ts
 * import type { ExpRichTextEmbedContext } from '@exponentialcms/angular/components';
 *
 * // <ng-template #embed let-e let-inline="inline"><app-object [id]="e.objectId" [inline]="inline" /></ng-template>
 * const context: ExpRichTextEmbedContext = { $implicit: { objectId: 57, size: 'medium', raw: {} }, inline: false };
 * ```
 */
export interface ExpRichTextEmbedContext {
  $implicit: EmbedAttributes;
  inline: boolean;
}

/**
 * The context of the `link` template of `ExpRichTextComponent`: `$implicit` holds the link's checked address
 * (`href`, already passed through `safeHref`), `target` (only `_blank`) and `title`; `content` and `nodes` render the
 * link's text: `<ng-container *ngTemplateOutlet="content; context: { $implicit: nodes }" />`.
 *
 * @example
 * ```ts
 * import type { ExpRichTextLinkContext } from '@exponentialcms/angular/components';
 *
 * // <ng-template #link let-l let-content="content" let-nodes="nodes">
 * //   <a [routerLink]="l.href"><ng-container *ngTemplateOutlet="content; context: { $implicit: nodes }" /></a>
 * // </ng-template>
 * declare const context: ExpRichTextLinkContext;
 * const href: string = context.$implicit.href;
 * ```
 */
export interface ExpRichTextLinkContext {
  $implicit: { href: string; target?: string; title?: string };
  content: TemplateRef<{ $implicit: Inline[] }>;
  nodes: Inline[];
}

/**
 * The context of the `custom` template of `ExpRichTextComponent`: the tag name as `$implicit`, its `attributes`,
 * `inline`, and `content` with `nodes` to render what the tag holds:
 * `<ng-container *ngTemplateOutlet="content; context: { $implicit: nodes }" />`.
 *
 * @example
 * ```ts
 * import type { ExpRichTextCustomContext } from '@exponentialcms/angular/components';
 *
 * // <ng-template #custom let-name let-attributes="attributes" let-content="content" let-nodes="nodes">
 * //   <aside [class]="'tag-' + name"><ng-container *ngTemplateOutlet="content; context: { $implicit: nodes }" /></aside>
 * // </ng-template>
 * declare const context: ExpRichTextCustomContext;
 * const name: string = context.$implicit;
 * ```
 */
export interface ExpRichTextCustomContext {
  $implicit: string;
  attributes: Record<string, string>;
  inline: boolean;
  content: TemplateRef<{ $implicit: Inline[] | Block[] }>;
  nodes: Inline[] | Block[];
}

const ALIGN = /^(left|right|center|justify)$/;

/**
 * A rich text (`ezxmltext`) as Angular elements, the counterpart of `RichText` of `@exponentialcms/react` and
 * `ExpRichText` of `@exponentialcms/vue`. A standalone component (selector `exp-rich-text`), shipped compiled for
 * the Angular linker, so it works in AOT and JIT applications, on the server and in the browser.
 *
 * The template walks the parsed tree: no HTML string is inserted, text is interpolated (escaped by Angular), link
 * addresses pass `safeHref` (`javascript:` and the like render the text without a link), and `target="_blank"`
 * links get `rel="noopener noreferrer"`. Inputs: `xml` (the field's stored XML) or `document` (a parsed tree, which
 * wins), `links` (the field's `links` of the GraphQL answer: the addresses the server resolved), `resolveLink`,
 * `headingOffset` (added to every level, kept within h1 to h6), and the templates `link`, `embed` and `custom` for what
 * only your application knows (see {@link ExpRichTextLinkContext}, {@link ExpRichTextEmbedContext},
 * {@link ExpRichTextCustomContext}). Without an `embed` template an embedded object is left out; without a `custom`
 * template a custom tag renders as `<div data-custom>` or `<span data-custom>` with its content.
 *
 * @example
 * ```ts
 * import type { Component } from '@angular/core';
 * import { ExpRichTextComponent } from '@exponentialcms/angular/components';
 *
 * // the metadata of a standalone component of yours (what you put in its decorator); the class has
 * // xml = input<string | null>(null), links = input<RichTextLink[] | null>(null) and a resolve function
 * export const articleBody: Component = {
 *   selector: 'app-body',
 *   imports: [ExpRichTextComponent],
 *   template: `
 *     <ng-template #embed let-e><app-embedded-object [id]="e.objectId" /></ng-template>
 *     <exp-rich-text [xml]="xml()" [links]="links()" [headingOffset]="1" [resolveLink]="resolve" [embed]="embed" />
 *   `,
 * };
 * ```
 */
@Component({
  selector: 'exp-rich-text',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
<ng-template #inlineTpl let-nodes>
  @for (node of nodes; track $index) {
    @switch (node.type) {
      @case ('text') {{{ node.value }}}
      @case ('strong') {<strong><ng-container *ngTemplateOutlet="inlineTpl; context: { $implicit: node.children }" /></strong>}
      @case ('emphasis') {<em><ng-container *ngTemplateOutlet="inlineTpl; context: { $implicit: node.children }" /></em>}
      @case ('break') {<br />}
      @case ('anchor') {@if (node.name) {<a [attr.id]="node.name"></a>}}
      @case ('link') {
        @let href = hrefOf(node.attributes);
        @if (href === null) {<ng-container *ngTemplateOutlet="inlineTpl; context: { $implicit: node.children }" />}
        @else if (link()) {<ng-container *ngTemplateOutlet="link(); context: { $implicit: linkProps(node.attributes, href), content: inlineTpl, nodes: node.children }" />}
        @else {<a [attr.href]="href" [attr.target]="node.attributes.target === '_blank' ? '_blank' : null" [attr.rel]="node.attributes.target === '_blank' ? 'noopener noreferrer' : null" [attr.title]="node.attributes.title || null"><ng-container *ngTemplateOutlet="inlineTpl; context: { $implicit: node.children }" /></a>}
      }
      @case ('embed') {@if (embed()) {<ng-container *ngTemplateOutlet="embed(); context: { $implicit: node.attributes, inline: true }" />}}
      @case ('custom') {
        @if (custom()) {<ng-container *ngTemplateOutlet="custom(); context: { $implicit: node.name, attributes: node.attributes, inline: true, content: inlineTpl, nodes: node.children }" />}
        @else {<span [attr.data-custom]="node.name"><ng-container *ngTemplateOutlet="inlineTpl; context: { $implicit: node.children }" /></span>}
      }
    }
  }
</ng-template>
<ng-template #blocksTpl let-nodes>
  @for (node of nodes; track $index) {
    @switch (node.type) {
      @case ('paragraph') {<p [attr.class]="alignClass(node.align)"><ng-container *ngTemplateOutlet="inlineTpl; context: { $implicit: node.children }" /></p>}
      @case ('heading') {
        @switch (levelOf(node.level)) {
          @case (1) {<h1 [attr.id]="node.anchor || null"><ng-container *ngTemplateOutlet="inlineTpl; context: { $implicit: node.children }" /></h1>}
          @case (2) {<h2 [attr.id]="node.anchor || null"><ng-container *ngTemplateOutlet="inlineTpl; context: { $implicit: node.children }" /></h2>}
          @case (3) {<h3 [attr.id]="node.anchor || null"><ng-container *ngTemplateOutlet="inlineTpl; context: { $implicit: node.children }" /></h3>}
          @case (4) {<h4 [attr.id]="node.anchor || null"><ng-container *ngTemplateOutlet="inlineTpl; context: { $implicit: node.children }" /></h4>}
          @case (5) {<h5 [attr.id]="node.anchor || null"><ng-container *ngTemplateOutlet="inlineTpl; context: { $implicit: node.children }" /></h5>}
          @default {<h6 [attr.id]="node.anchor || null"><ng-container *ngTemplateOutlet="inlineTpl; context: { $implicit: node.children }" /></h6>}
        }
      }
      @case ('list') {
        @if (node.ordered) {<ol>@for (item of node.items; track $index) {<li><ng-container *ngTemplateOutlet="blocksTpl; context: { $implicit: item }" /></li>}</ol>}
        @else {<ul>@for (item of node.items; track $index) {<li><ng-container *ngTemplateOutlet="blocksTpl; context: { $implicit: item }" /></li>}</ul>}
      }
      @case ('table') {
        <table>@if (node.caption) {<caption>{{ node.caption }}</caption>}<tbody>@for (row of node.rows; track $index) {<tr>@for (cell of row; track $index) {@if (cell.header) {<th [attr.colspan]="cell.colspan ?? null" [attr.rowspan]="cell.rowspan ?? null"><ng-container *ngTemplateOutlet="blocksTpl; context: { $implicit: cell.children }" /></th>} @else {<td [attr.colspan]="cell.colspan ?? null" [attr.rowspan]="cell.rowspan ?? null"><ng-container *ngTemplateOutlet="blocksTpl; context: { $implicit: cell.children }" /></td>}}</tr>}</tbody></table>
      }
      @case ('literal') {<pre>{{ node.value }}</pre>}
      @case ('embed') {@if (embed()) {<ng-container *ngTemplateOutlet="embed(); context: { $implicit: node.attributes, inline: false }" />}}
      @case ('custom') {
        @if (custom()) {<ng-container *ngTemplateOutlet="custom(); context: { $implicit: node.name, attributes: node.attributes, inline: false, content: blocksTpl, nodes: node.children }" />}
        @else {<div [attr.data-custom]="node.name"><ng-container *ngTemplateOutlet="blocksTpl; context: { $implicit: node.children }" /></div>}
      }
    }
  }
</ng-template>
<ng-container *ngTemplateOutlet="blocksTpl; context: { $implicit: tree().children }" />
`,
})
export class ExpRichTextComponent {
  /** The stored XML (the field `xml` of RichText); `null`, `undefined` or `''` render nothing. */
  readonly xml = input<string | null | undefined>(null);
  /** A tree of `parseRichText()`; wins over `xml`. */
  readonly document = input<RichTextDocument | null | undefined>(null);
  /** The links of the field as the GraphQL API answers them (`body { xml links { urlId nodeId objectId href anchor } }`). */
  readonly links = input<readonly RichTextLink[] | null | undefined>(null);
  /** The address of a link into the site; undefined: `links`, then its href; null: no link. */
  readonly resolveLink = input<((attributes: LinkAttributes) => string | null | undefined) | null | undefined>(null);
  /** Added to every heading level (the page has its own h1), kept within h1 to h6. */
  readonly headingOffset = input<number | null | undefined>(0);
  /** A link template of yours (a router link), see {@link ExpRichTextLinkContext}; default: `<a>`. */
  readonly link = input<TemplateRef<ExpRichTextLinkContext> | null | undefined>(null);
  /** An embedded object template, see {@link ExpRichTextEmbedContext}; default: nothing. */
  readonly embed = input<TemplateRef<ExpRichTextEmbedContext> | null | undefined>(null);
  /** A custom tag template, see {@link ExpRichTextCustomContext}; default: `<div data-custom>` / `<span data-custom>`. */
  readonly custom = input<TemplateRef<ExpRichTextCustomContext> | null | undefined>(null);

  /** The parsed tree. */
  protected readonly tree = computed<RichTextDocument>(() => this.document() ?? parseRichText(this.xml()));

  /** The checked address of a link, or null to render its text without a link. */
  protected hrefOf(attributes: LinkAttributes): string | null {
    const resolver = this.resolveLink();
    let resolved = resolver ? resolver(attributes) : undefined;
    if (resolved === undefined) {
      resolved = hrefFromLinks(attributes, this.links());
    }
    const raw = resolved === undefined ? (attributes.href ?? null) : resolved;
    return safeHref(raw && attributes.anchor && !raw.includes('#') ? `${raw}#${attributes.anchor}` : raw);
  }

  /** What a `link` template receives as `$implicit`. */
  protected linkProps(attributes: LinkAttributes, href: string): ExpRichTextLinkContext['$implicit'] {
    const props: ExpRichTextLinkContext['$implicit'] = { href };
    if (attributes.target === '_blank') props.target = '_blank';
    if (attributes.title) props.title = attributes.title;
    return props;
  }

  /** The heading level with the offset, within 1 to 6. */
  protected levelOf(level: number): number {
    const offset = this.headingOffset();
    const add = typeof offset === 'number' && Number.isFinite(offset) ? Math.trunc(offset) : 0;
    return Math.min(6, Math.max(1, level + add));
  }

  /** The class of an aligned paragraph, or null. */
  protected alignClass(align: string | undefined): string | null {
    return align && ALIGN.test(align) ? `text-${align}` : null;
  }
}
