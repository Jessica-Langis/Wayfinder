# Retired outdoor scenes

The spring orchard, summer lake and fall forest that once filled the top of the page. The app has drawn only the
indoor cabin since commit `455d1cf`; the painting code stayed behind, unreachable, until it was archived here.
The artwork is mostly **drawing code**, not image files.

| Folder | Contents |
|---|---|
| `source/scene.js.txt` | The whole scene module as of commit `4231f35`, before the unreachable parts were removed |
| `source/app.css.txt` | Styles from the same commit |
| `renders/` | How each outdoor scene looked: times of day, weather, holidays, activities |
| `reference/` | Copies of the design references from `scene/` |

The `.txt` ending is deliberate. A runnable copy of the old app on this site would read and write the real saved data.

## Using it again

- To see it running, check out commit `4231f35` in a separate folder, serve it locally (never on the live site) and
  change `buildSceneCore(W,H,"cabin")` in `js/scene.js` to pass `"spring"`, `"lake"` or `"fall"`.
- To regenerate the renders: `node tools/render-outdoor-archive.js 4231f35`.
