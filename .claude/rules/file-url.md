# File URL (S3 / CDN)

Uploaded files show up under different hosts depending on the environment and where the URL came from.
Code that compares URL strings works in one environment and silently breaks in the other. This has
caused repeated bugs (S3 URLs showing in prod, lost image order, attachments judged "unreferenced").

| Where the URL comes from | develop | prod |
| --- | --- | --- |
| API response `FileItem.fileUrl` | S3 dev bucket | **CDN** (`cdn.weeth.kr`) |
| Post body `<img src>` / `data-src` (saved by the editor from the presigned PUT URL) | S3 dev bucket | **S3 prod bucket** |
| Right after upload, before saving (`useFileUploadCore`) | S3 (presigned URL without query) | S3 |

The storage key (`POST/2026-10/{uuid}_{original name}`) is the only value that stays the same everywhere.

## Rules

1. **Never compare file URLs as strings** (`===`, `includes`, `%20` replacing). Use `src/lib/board/fileUrl.ts`:
   `urlMatchesStorageKey`, `isSameFileUrl`, `findFileByUrl`. They ignore the host, query and percent-encoding.
2. **Show the response `fileUrl`, not the URL stored in the body.** When rendering body HTML, run
   `resolveContentFileUrls(content, post.fileUrls)`. Do the same for thumbnails built from the body (`toDisplayImages`).
   Post detail renders stored HTML (`PostCardBody`, `dangerouslySetInnerHTML`), not Tiptap. Tiptap NodeViews such as
   `FileAttachmentView` do not run there; attachment cards are built in `PostCardBody`'s effect. Fix and test both paths.
3. **Declare hosts only in `src/constants/board/fileHosts.ts` (`FILE_URL_HOSTS`).** `next.config.ts` image patterns
   and the `/api/download` allowlist read it. `src/constants/board/__tests__/fileHosts.test.ts` fails on hardcoded hosts elsewhere.
4. **Downloads go through `buildDownloadUrl()` (`/api/download`).** `<a download>` is ignored for cross-origin S3/CDN
   links, so the browser would save the storage key (`{uuid}_name`) as the file name.
   In the Capacitor app (`isNativeApp()`), the WebView cannot handle the proxy's attachment response, so download
   links call `openOriginalInNativeApp()` to open the original file URL in the external browser instead.
5. **API `fileName` and the node's `data-file-name` are original names — use them as-is.** Apply `stripUuidPrefix()`
   only to names derived from a URL or storage key (`stripUuidPrefix(fileNameFromUrl(url))`). It removes only a full
   UUID prefix; never cut at the first `_` (`Sample(1)A_2주차.pdf`, `20240315_회의록.pdf`).
6. **Do not decode `storageKey`.** It is the raw stored value; only the URL side is decoded (`toDecodedPath`), so a
   literal `%20` in a file name stays distinct from a space.

## Verification (required for any change touching file URLs)

- Tests that compare or rewrite file URLs must run in both environments with
  `it.each(FILE_URL_ENVIRONMENTS)` / `fileUrlsIn(env, storageKey)` from `src/test-utils/fileUrlEnvironments.ts`.
  A test that only uses one host does not count.
- Include at least one storage key with Korean, spaces and special characters (`[]`, `#`, `&`, `()`).
- Run:
  ```bash
  pnpm exec jest --runInBand src/lib/board src/hooks/board src/constants/board src/lib/__tests__/contentDisposition.test.ts
  ```
- Search for new string comparisons before handing off:
  ```bash
  git diff <base>...HEAD -- src | grep -nE "fileUrl\s*===|===\s*[a-zA-Z.]*fileUrl|replace\(/%20|amazonaws|cdn\.weeth"
  ```
- If a real check is possible, open the same post on develop and prod (or a prod-like CDN response) and confirm
  body images, attachment downloads and list thumbnails.

Background: [[s3-cdn-파일-url-불일치]] in `docs/트러블슈팅/`.
