# Cozy Island Studio

Cozy Island Studio is an interactive island-planning canvas for sketching an
Animal Crossing: New Horizons-inspired island layout before making changes in
game.

## Current features

- A studio home page linking to island and farm home pages; the island home
  page includes a welcome letter, the saved island name, and links to the
  Island Designer, Island Handbook, and Scrapbook. The farm home page includes
  Grandpa's welcome letter and links to the Farm Handbook and Farm Scrapbook,
  with a placeholder for the forthcoming Farm Designer; every workspace
  provides a button back to the studio home, and farm pages link directly to
  each other and to feedback
- An organic 7 × 6-acre map (112 × 96 tiles) with an 80 × 64-tile core area
- Freeform regular, pine, fruit, and coconut trees, flowers, rocks, villager homes,
  player home, and campsite
- Flower species and color selection for roses, hyacinths, tulips, cosmos, lilies,
  mums, pansies, windflowers, and Lily of the Valley
- Flower placement distinguishes seed and hybrid colors; Lily of the Valley is a
  white natural spawn for 5-star islands and cannot be bred
- A saved produce tracker for five orchard fruits, coconuts, crops, pumpkin
  colors, bamboo shoots, five mushroom varieties, and turnips
- Native-fruit selection, collection progress, crop-start notes, growing tips,
  and fruit sale values
- Movable, resizable bridge and incline placements
- A freehand path tool with dirt, brick, and stone materials and circular or
  square brush tips; click to stamp or drag to paint
- An eraser for removing whole path or terrain features, or brushing away small
  areas; brush strokes can be undone and are saved with island versions
- A Buildings tool for Nook's Cranny, Resident Services, Museum, Able Sisters, Hotel, and Airport
- Tile-sized footprints: Resident Services 12 × 10; Nook's Cranny and Museum 7 × 4;
  Able Sisters and Player Home 5 × 4; Villager Homes, Campsite, and Bridges 4 × 4;
  Inclines 2 × 4; Airport defaults to 9 × 4 tiles (9 tiles wide)
- Hotel defaults to 7 × 4 tiles and can be resized
- Island limit of 10 bridges and 10 inclines, with placement controls disabled at the limit
- One each of Nook's Cranny, Resident Services, Museum, Able Sisters, Hotel, and Airport;
  house limits are tracked separately
- Resident limits of 10 animal villagers and 8 player homes (18 permanent residents total)
- Happy Home Paradise-gated villager house customization: four shapes, siding, roof,
  door styles/colors/decorations, and saved notes for interior categories
- Remodeling unlock tracking for HHP ownership, 30 vacation homes, and resort facilities
- Without the remodeling unlock, track villager-specific default exteriors, furniture gifts,
  and door wreaths
- Object selection, repositioning, resizing, and deletion
- One movable, rotatable, resizable shoreline dock per island, defaulting to a
  horizontal 8 × 4-tile footprint
- Placeable crops, pumpkin colors, and forageables; fruit varieties are placed
  as tree types and remain part of the produce tracker
- Undo for recent island edits, with up to 50 steps
- Named, immutable island versions with case-insensitive unique names
- Save and open versions across page reloads using browser local storage
- Select and permanently delete one or multiple saved island versions
- An Island Lore workspace with prefilled island-official and NPC profiles,
  a customizable handbook header, editable villager lore with optional images, and sections for
  history, landmarks, businesses, traditions, mysteries, and future plans;
  an island image, Island Basics, and navigation to Island Information, Island
  Characters, and Island Design appear on the main lore page; a color palette
  and up to six inspiration images autosave locally across layouts
- An Island Scrapbook for uploading multiple game screenshots, adding titles
  and taglines, and saving images locally in browser storage
- A Farm Scrapbook with the same features and its own separate local image storage
- A Farm Handbook with farm details, Community Center checklist progress, notes,
  and an editable task list saved on this device; Farm Tasks also shows unchecked
  Community Center items for the current season. Checklist progress counts each
  unique item, including optional choices, and is not in-game bundle completion.
  The Villagers page is coming soon
- Community Center checklists for standard seasonal bundles and shared
  year-round and seasonal goals, saved on this device
- New-island workflow with confirmation before discarding unsaved changes
- Reset the current island map while keeping saved versions available to reopen
- Circular or square terrain brushes for rivers, ponds, waterfalls, and
  low/high cliffs that darken with height and join seamlessly at the same
  height, plus freeform pond outlines
- Rivers, ponds, and waterfalls share a continuous water style so connected features blend together
- Wooden bridges snap across rivers; stone stair inclines connect across cliff
  edges and can be freely rotated after placement
- A square default island shoreline with surrounding water and a sandy beach
- A 7 × 6 acre map grid with fine 16 × 16 tile divisions and coordinate labels
- An adjustable 5 × 3-tile hidden north beach, flanked by cliffs with one
  entrance and a boat offshore
- Subtle natural coastline and beach curves, with movable small boulders and
  large rounded rock clusters
- One small grass-colored peninsula that can be repositioned along the shore
  and rotated slightly with its tip handle
- Island-shape editing with directional stretch handles and freeform shoreline points
- Two river mouths that can be repositioned along the coastline and angled
  slightly with their inland handles
- Original illustrated building icons, including the Nook's Cranny market,
  Able Sisters boutique, columned stone museum, and seaside hotel
- Cottage-style villager homes with pastel siding, flower boxes, climbing vines,
  and a winding stone path; the player home adds a chimney and front porch
- A colorful island airport terminal with yellow, blue, green, or orange
  facades, a control tower, wooden dock, and seaplane
- A custom brick-and-green-roof Resident Services hall and illustrated produce icons
- East, south, and west river-mouth starting layouts
- Zoom controls, scroll-wheel zoom, and canvas panning
- Object details with tile position, footprint, grid reference, and island counts
- Quick links to community villager-hunting and turnip-trading tools

Guest data stays in browser storage on the current device. The current island
draft is saved locally even before it is saved as a named version. With an
optional email/password account, island and farm data, the current draft, and
images also sync across devices. The account bar reports whether changes are
pending, synced, or need attention.

On the farm home page, create and select named farms. Each farm keeps its own
handbook, Community Center checklist, and scrapbook, and changes save
automatically. Existing farm data remains with the original farm.

Opening a saved version or starting a new island replaces the current design
after confirmation when it has unsaved changes. Reset Island always asks for
confirmation, clears the current design, and keeps saved versions available
through Open. Undo history is limited to the current editing session and is not
included in saved versions.

## Supabase account storage setup

The migration
[`20261206160000_create_private_studio_storage.sql`](supabase/migrations/20261206160000_create_private_studio_storage.sql)
creates private, per-account documents and an image bucket without changing the
feedback tables or bucket. Review the migration and back up the project before
running it once in the Supabase SQL Editor. Do not put service-role keys or
database passwords in client code.

Enable email/password authentication in Supabase. In Auth URL Configuration,
set the Site URL to the deployed app instead of localhost, and add the deployed
app's URL (origin and pathname) to Redirect URLs. Signup, confirmation resends,
email changes, and password resets return to the current app URL; it must be
allowed there. If email templates are customized, ensure their confirmation
links honor the requested redirect. Existing emails pointing to localhost must
be replaced using Resend confirmation email.

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to the project's public
URL and publishable/anon key. Signup may require email confirmation before
the user can sign in. Email changes may require confirmation from both the
old and new addresses, depending on Supabase Auth settings.

Run [`20261206230000_attribute_feedback_to_accounts.sql`](supabase/migrations/20261206230000_attribute_feedback_to_accounts.sql)
before deploying account-linked feedback. Signed-in submissions record the
account ID; guest submissions remain anonymous. Existing feedback stays
unlinked. Deleting an account removes its ID from retained feedback.
Feedback screenshots are stored in the existing public feedback image bucket.

For password resets, allow the deployed app's URL (origin and pathname) in
Supabase Auth's Redirect URLs. Users can request a reset link from the sign-in
form or change their password while signed in. Reset links open the app to set
a new password; they must be used before they expire.

On the first sign-in on a device, the app asks before importing guest data.
Farm handbooks, Community Center checklists, and farm scrapbooks are imported
together; other sections can be imported separately. Importing over an existing
account section replaces it only after confirmation; the original guest data
remains on the device.
Account caches are separate from guest data and other accounts. An account can
be open in only one tab per browser, using the browser's Web Locks API.

Opening account data requires a network connection. Changes are saved on the
device first and then synced automatically. If a save fails, use Retry sync;
unsynced changes remain in the account's device cache and are retried on the
next sign-in. Do not clear browser storage while changes are pending. Use
Refresh from account to load changes made on another device while the app is
already open. When the same section changes on another device, choose which
version to keep; neither version is silently overwritten. Account caches
remain in the browser after sign-out, including any unsynced changes.

Images use private objects under `<user-id>/...` in
`cozy-studio-user-images`, with metadata and paths in the account documents.
Removed or replaced images may remain as private, unreferenced objects until
account deletion.

### Account deletion setup

Before enabling deletion, back up the project and run
[`20261207000000_prepare_account_deletion.sql`](supabase/migrations/20261207000000_prepare_account_deletion.sql)
after the storage and feedback migrations. Deploy
[`delete-account/index.ts`](supabase/functions/delete-account/index.ts) as an
Edge Function named `account-deletion` with JWT verification enabled. Supabase
provides its server-only service role key to the function; never expose that key
to the browser. Confirm the deployment and deletion flow in a separate test
project before configuring production.

Set `VITE_ACCOUNT_DELETION_ENABLED=true` only after deploying the migration and
function. If the deployed function has a different URL slug, set
`VITE_ACCOUNT_DELETION_FUNCTION` to that slug. Otherwise the app uses
`account-deletion`. A missing or misconfigured service blocks account access
while deletion is enabled so an incomplete deletion cannot restart sync.

Deletion requires the current password and an explicit confirmation. It removes
the Auth account, synced documents, private images including orphaned images,
and this device's account cache. Guest data is preserved; caches on other devices
must be cleared separately. Feedback and its public screenshots are retained,
and account links are removed. A failed operation remains pending and can be
retried; an interrupted server operation may take up to 15 minutes to unlock.
For unrecognized storage objects or feedback image paths, contact support rather
than deleting them manually.

## Development

From this directory:

```sh
npm install
npm run dev
```

Run the production build, lint checks, and tests with:

```sh
npm run build
npm run lint
npm test
```
#   c o z y - i s l a n d - s t u d i o  
 #   c o z y - i s l a n d - s t u d i o  
 