# 06: Query keys

**Shows:** `queryKey()`, the key under which an answer is kept in `TransferState`: `exp:<hash of the text>:<hash of
the variables>`.

```bash
npm run build && npm run examples -- 06
```

| Variables | Same key? |
|---|---|
| `{ a: 1, b: 2 }` and `{ b: 2, a: 1 }` (at any depth) | yes |
| none and `{}` | yes |
| `{ a: undefined }` and `{}` | yes (JSON drops `undefined`) |
| `[1, 2]` and `[2, 1]` | no |
| `new Date(1)` and `new Date(2)` | no: a `Date` is keyed by its ISO string |
| `new Date(1)` and `new Date(1).toISOString()` | yes: the same JSON |
| the same query with other whitespace | no |

Each hash has 53 bits: a collision between the few dozen queries of one page is not a practical concern.
