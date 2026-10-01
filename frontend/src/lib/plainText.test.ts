import { describe, expect, it } from 'vitest';
import { stripBidiControls, tokenizePlainText } from './plainText';

describe('stripBidiControls', () => {
  it('removes bidi embeddings, overrides and isolates but keeps other text', () => {
    expect(stripBidiControls('invoice‮fdp.exe')).toBe('invoicefdp.exe');
    expect(stripBidiControls('⁦a⁧b⁨c⁩ ‪d‫e‬f‭')).toBe('abc def');
    expect(stripBidiControls('Привет, 你好 — ok')).toBe('Привет, 你好 — ok');
  });
});

describe('tokenizePlainText', () => {
  it('returns plain text as a single text token', () => {
    expect(tokenizePlainText('Hello\nworld')).toEqual([{ kind: 'text', text: 'Hello\nworld' }]);
    expect(tokenizePlainText('')).toEqual([]);
  });

  it('links http(s) URLs with a normalised href and keeps the text around them', () => {
    expect(tokenizePlainText('See https://example.com/emily-process-map for the map')).toEqual([
      { kind: 'text', text: 'See ' },
      { kind: 'link', text: 'https://example.com/emily-process-map', href: 'https://example.com/emily-process-map' },
      { kind: 'text', text: ' for the map' },
    ]);
    expect(tokenizePlainText('HTTP://Example.COM')).toEqual([
      { kind: 'link', text: 'HTTP://Example.COM', href: 'http://example.com/' },
    ]);
  });

  it('leaves trailing punctuation and unbalanced closing brackets outside the link', () => {
    expect(tokenizePlainText('Done: https://a.dev/x.')).toEqual([
      { kind: 'text', text: 'Done: ' },
      { kind: 'link', text: 'https://a.dev/x', href: 'https://a.dev/x' },
      { kind: 'text', text: '.' },
    ]);
    expect(tokenizePlainText('(see https://a.dev/x)')).toEqual([
      { kind: 'text', text: '(see ' },
      { kind: 'link', text: 'https://a.dev/x', href: 'https://a.dev/x' },
      { kind: 'text', text: ')' },
    ]);
    expect(tokenizePlainText('https://en.wikipedia.org/wiki/Foo_(bar)')).toEqual([
      { kind: 'link', text: 'https://en.wikipedia.org/wiki/Foo_(bar)', href: 'https://en.wikipedia.org/wiki/Foo_(bar)' },
    ]);
  });

  it('never links other schemes', () => {
    const inputs = ['javascript:alert(1)', 'data:text/html,<b>x</b>', 'ftp://files.example.com', 'www.example.com'];
    for (const input of inputs) expect(tokenizePlainText(input)).toEqual([{ kind: 'text', text: input }]);
    expect(tokenizePlainText('javascript:alert(1)//https://x.dev')).toEqual([
      { kind: 'text', text: 'javascript:alert(1)//' },
      { kind: 'link', text: 'https://x.dev', href: 'https://x.dev/' },
    ]);
  });

  it('does not link URLs that carry credentials (a common phishing trick)', () => {
    expect(tokenizePlainText('https://stripe.com@evil.example/login')).toEqual([
      { kind: 'text', text: 'https://stripe.com@evil.example/login' },
    ]);
  });

  it('does not link URLs without a host', () => {
    expect(tokenizePlainText('https:// nothing')).toEqual([{ kind: 'text', text: 'https:// nothing' }]);
  });

  it('strips bidi controls before linking', () => {
    expect(tokenizePlainText('go https://a.dev/‮exe.txt')).toEqual([
      { kind: 'text', text: 'go ' },
      { kind: 'link', text: 'https://a.dev/exe.txt', href: 'https://a.dev/exe.txt' },
    ]);
  });
});
