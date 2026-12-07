/** ExpImageComponent: an <img> of an image alias of Exponential, on imageAttributes() of the client (safe addresses only). */

import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { imageAttributes, type ImageAttributes, type ImageValueLike } from '@exponentialcms/client';

/**
 * An `<img>` of one image alias, the counterpart of `ExpImage` of `@exponentialcms/react` and
 * `@exponentialcms/vue`. A standalone component (selector `exp-image`, which renders the `<img>` inside), shipped
 * compiled for the Angular linker. Built on `imageAttributes()` of `@exponentialcms/client`: width and height of the
 * alias, a `srcset` of other aliases by width (with `sizes`), the image's alternative text (or the `alt` input as
 * fallback, else `''`), `loading="lazy"` unless you say `eager`, and `decoding="async"`. Renders nothing when the
 * alias was not asked for or its address is not safe (`javascript:`, `data:`, another host by `//`).
 *
 * Inputs: `image` (the Image value of the query), `alias` (required), `srcSetAliases`, `sizes`, `alt`, `loading`,
 * `imageClass` (the class of the `<img>`).
 *
 * @example
 * ```ts
 * import type { Component } from '@angular/core';
 * import { ExpImageComponent } from '@exponentialcms/angular/components';
 *
 * // image { alt variations(aliases: ["i480", "i1200"]) { alias url width height } }
 * // the metadata of a standalone component of yours; its class has image = input<ImageValueLike | null>(null)
 * export const teaserImage: Component = {
 *   selector: 'app-teaser-image',
 *   imports: [ExpImageComponent],
 *   template: `<exp-image [image]="image()" alias="i1200" [srcSetAliases]="['i480', 'i1200']" sizes="(min-width: 800px) 50vw, 100vw" />`,
 * };
 * ```
 */
@Component({
  selector: 'exp-image',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (attributes(); as a) {<img [attr.src]="a.src" [attr.alt]="a.alt" [attr.width]="a.width ?? null" [attr.height]="a.height ?? null" [attr.srcset]="a.srcset ?? null" [attr.sizes]="a.sizes ?? null" [attr.class]="imageClass() || null" [attr.loading]="loading() === 'eager' ? 'eager' : 'lazy'" decoding="async" />}`,
})
export class ExpImageComponent {
  /** The Image value of the query (`image { alt variations(aliases: [...]) { alias url width height } }`). */
  readonly image = input<ImageValueLike | null | undefined>(null);
  /** The alias to show (one of the variations asked for). */
  readonly alias = input.required<string>();
  /** Aliases for `srcset`, by width (the variations asked for). */
  readonly srcSetAliases = input<string[] | null | undefined>(null);
  /** The `sizes` attribute, used only with a `srcset`. */
  readonly sizes = input<string | null | undefined>(null);
  /** Alternative text when the image has none (default `''`, decorative). */
  readonly alt = input<string | null | undefined>(null);
  /** `lazy` (the default) or `eager` (an image above the fold). */
  readonly loading = input<'lazy' | 'eager' | null | undefined>('lazy');
  /** The class of the `<img>`. */
  readonly imageClass = input<string | null | undefined>(null);

  /** The attributes of the `<img>`, or null for nothing. */
  protected readonly attributes = computed<ImageAttributes | null>(() => {
    const options: { srcSetAliases?: string[]; sizes?: string; alt?: string } = {};
    const srcSet = this.srcSetAliases();
    const sizes = this.sizes();
    const alt = this.alt();
    if (srcSet) options.srcSetAliases = srcSet;
    if (sizes) options.sizes = sizes;
    if (alt) options.alt = alt;
    return imageAttributes(this.image(), this.alias(), options);
  });
}
