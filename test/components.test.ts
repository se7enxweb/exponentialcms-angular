// Renders ExpRichTextComponent and ExpImageComponent with Angular's server renderer (JIT: @angular/compiler is
// loaded first), so the templates run as they do in an application.
import '@angular/compiler';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Component, provideZonelessChangeDetection, type Type } from '@angular/core';
import { bootstrapApplication, type BootstrapContext } from '@angular/platform-browser';
import { provideServerRendering, renderApplication } from '@angular/platform-server';
import { NgTemplateOutlet } from '@angular/common';
import { parseRichText, type RichTextLink } from '@exponentialcms/richtext';
import type { ImageValueLike } from '@exponentialcms/client';
import { ExpImageComponent, ExpRichTextComponent } from '../src/components.js';

/** The HTML inside <app-root> of a host component rendered on the server, without Angular's comments and attributes. */
async function render(host: Type<unknown>): Promise<string> {
  const html = await renderApplication(
    (context: BootstrapContext) => bootstrapApplication(host, { providers: [provideServerRendering(), provideZonelessChangeDetection()] }, context),
    { document: '<html><head></head><body><app-root></app-root></body></html>', url: '/' },
  );
  const inner = /<app-root[^>]*>([\s\S]*)<\/app-root>/.exec(html)?.[1] ?? '';
  return inner
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/ ng-reflect-[a-z-]+="[^"]*"/g, '')
    .replace(/ _ng(content|host)-[a-z0-9-]+(="")?/gi, '')
    .replace(/<exp-rich-text[^>]*>|<\/exp-rich-text>|<exp-image[^>]*>|<\/exp-image>/g, '');
}

const XML = `<?xml version="1.0" encoding="utf-8"?>
<section xmlns:custom="http://ez.no/namespaces/ezpublish3/custom/" xmlns:xhtml="http://ez.no/namespaces/ezpublish3/xhtml/">
<section><header>Title &lt;script&gt;</header>
<paragraph align="center">Hello <strong>bold</strong> <emphasize>it</emphasize> &lt;img src=x onerror=alert(1)&gt;
<link href="javascript:alert(1)">bad</link> <link href="https://example.com" target="_blank" xhtml:title="t">good</link>
<link node_id="60">about</link></paragraph>
<ul><li><paragraph>one</paragraph></li><li><paragraph>two</paragraph></li></ul>
<table><tr><th><paragraph>h</paragraph></th><td xhtml:colspan="2"><paragraph>c</paragraph></td></tr></table>
<literal>&lt;b&gt;code&lt;/b&gt;</literal>
<embed object_id="57" size="medium"/>
<custom name="factbox"><paragraph>fact</paragraph></custom>
</section></section>`;

test('ExpRichTextComponent renders the tree as elements: text escaped, unsafe links lose their address', async () => {
  @Component({ selector: 'app-root', imports: [ExpRichTextComponent], template: `<exp-rich-text [xml]="xml" [resolveLink]="resolve" />` })
  class Host {
    xml = XML;
    resolve = (l: { nodeId?: number }) => (l.nodeId ? `/node/${l.nodeId}` : undefined);
  }
  const html = await render(Host);
  assert.match(html, /<h1>Title &lt;script&gt;<\/h1>/);
  assert.match(html, /<p class="text-center">Hello <strong>bold<\/strong> <em>it<\/em> &lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(html, /<img|<script/);
  assert.doesNotMatch(html, /javascript:/);
  assert.match(html, /bad/, 'the unsafe link keeps its text, without <a>');
  assert.match(html, /<a href="https:\/\/example\.com" target="_blank" rel="noopener noreferrer" title="t">good<\/a>/);
  assert.match(html, /<a href="\/node\/60">about<\/a>/);
  assert.match(html, /<ul><li><p>one<\/p><\/li><li><p>two<\/p><\/li><\/ul>/);
  assert.match(html, /<th><p>h<\/p><\/th><td colspan="2"><p>c<\/p><\/td>/);
  assert.match(html, /<pre>&lt;b&gt;code&lt;\/b&gt;<\/pre>/);
  assert.match(html, /<div data-custom="factbox"><p>fact<\/p><\/div>/);
  assert.doesNotMatch(html, /57/, 'no embed template: the embed is left out');
});

test('ExpRichTextComponent takes a tree, links of the answer, a heading offset and templates', async () => {
  const links: RichTextLink[] = [{ nodeId: 60, href: '/about-us' }];
  @Component({
    selector: 'app-root',
    imports: [ExpRichTextComponent, NgTemplateOutlet],
    template: `
      <ng-template #embed let-e let-inline="inline"><figure [attr.data-object]="e.objectId" [attr.data-inline]="inline"></figure></ng-template>
      <ng-template #custom let-name let-content="content" let-nodes="nodes"><aside [attr.class]="'tag-' + name"><ng-container *ngTemplateOutlet="content; context: { $implicit: nodes }" /></aside></ng-template>
      <ng-template #link let-l let-content="content" let-nodes="nodes"><a class="router" [attr.href]="l.href"><ng-container *ngTemplateOutlet="content; context: { $implicit: nodes }" /></a></ng-template>
      <exp-rich-text [document]="doc" [links]="links" [headingOffset]="1" [embed]="embed" [custom]="custom" [link]="link" />
    `,
  })
  class Host {
    doc = parseRichText(XML);
    links = links;
  }
  const html = await render(Host);
  assert.match(html, /<h2>Title &lt;script&gt;<\/h2>/);
  assert.match(html, /<a class="router" href="\/about-us">about<\/a>/);
  assert.match(html, /<a class="router" href="https:\/\/example\.com">good<\/a>/);
  assert.match(html, /<figure data-object="57" data-inline="false"><\/figure>/);
  assert.match(html, /<aside class="tag-factbox"><p>fact<\/p><\/aside>/);
});

test('ExpRichTextComponent keeps headings h1 to h6 and renders nothing for an empty field', async () => {
  const xml = '<section><header>T</header></section>';
  const level = async (offset: number): Promise<string> => {
    @Component({ selector: 'app-root', imports: [ExpRichTextComponent], template: `<exp-rich-text [xml]="xml" [headingOffset]="offset" />` })
    class Host {
      xml = xml;
      offset = offset;
    }
    return /<(h\d)>/.exec(await render(Host))?.[1] ?? '';
  };
  assert.equal(await level(99), 'h6');
  assert.equal(await level(-9), 'h1');
  assert.equal(await level(Number.NaN), 'h1');
  assert.equal(await level(1.7), 'h2');
  @Component({ selector: 'app-root', imports: [ExpRichTextComponent], template: `<exp-rich-text [xml]="xml" />` })
  class Empty {
    xml: string | null = null;
  }
  assert.equal((await render(Empty)).trim(), '');
});

const IMAGE: ImageValueLike = {
  alt: 'Harbour',
  variations: [
    { alias: 'small', url: '/s.jpg', width: 300, height: 200 },
    { alias: 'large', url: '/l.jpg', width: 1200, height: 800 },
    { alias: 'evil', url: 'javascript:alert(1)', width: 10, height: 10 },
  ],
};

test('ExpImageComponent renders a safe lazy <img> with a srcset, and nothing for an unsafe or missing alias', async () => {
  @Component({
    selector: 'app-root',
    imports: [ExpImageComponent],
    template: `<exp-image [image]="image" alias="large" [srcSetAliases]="['small', 'large', 'evil']" sizes="100vw" imageClass="hero" />`,
  })
  class Host {
    image = IMAGE;
  }
  const html = await render(Host);
  assert.match(html, /<img /);
  assert.match(html, /src="\/l\.jpg"/);
  assert.match(html, /alt="Harbour"/);
  assert.match(html, /width="1200"/);
  assert.match(html, /height="800"/);
  assert.match(html, /srcset="\/s\.jpg 300w, \/l\.jpg 1200w"/);
  assert.match(html, /sizes="100vw"/);
  assert.match(html, /class="hero"/);
  assert.match(html, /loading="lazy"/);
  assert.match(html, /decoding="async"/);
  assert.doesNotMatch(html, /javascript/);

  @Component({ selector: 'app-root', imports: [ExpImageComponent], template: `<exp-image [image]="image" alias="evil" /><exp-image [image]="image" alias="none" />` })
  class Unsafe {
    image = IMAGE;
  }
  assert.doesNotMatch(await render(Unsafe), /<img/);

  @Component({ selector: 'app-root', imports: [ExpImageComponent], template: `<exp-image [image]="image" alias="small" alt="fallback" loading="eager" />` })
  class Fallback {
    image: ImageValueLike = { variations: IMAGE.variations ?? [] };
  }
  const fallback = await render(Fallback);
  assert.match(fallback, /alt="fallback"/);
  assert.match(fallback, /loading="eager"/);
  assert.doesNotMatch(fallback, /srcset/);
});
