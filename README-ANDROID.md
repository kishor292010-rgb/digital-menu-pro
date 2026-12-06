# Digital Menu Pro — Android-only setup

This is a starter production architecture for a multi-restaurant digital menu. It is a static website plus Supabase. It does not require Android Studio.

## 0. What you need
- Android phone/tablet
- Termux (from F-Droid or its official GitHub releases)
- GitHub account
- Supabase account
- Cloudflare account

## 1. Create the Supabase project
1. Open https://supabase.com/ and create a project.
2. Save the database password somewhere private.
3. In the project, open SQL Editor → New query.
4. Open `supabase-schema.sql` from this project, copy all SQL, paste it into SQL Editor, and run it.
5. Open Project Settings → API (or Connect). Copy the Project URL and the anon/public publishable key. Do NOT copy the `service_role` or secret key.

## 2. Add the browser configuration
1. Open `config.js` in Acode.
2. Put your Supabase Project URL in `SUPABASE_URL`.
3. Put the anon/public publishable key in `SUPABASE_ANON_KEY`.
4. Save the file. The anon/publishable key is designed to be visible in browser code; RLS is the security boundary. It is okay for this public key to be in the website repository. Never add a `service_role` or secret key.

## 3. Create your first restaurant and owner
The starter intentionally has no public owner-signup form. This prevents random visitors from creating restaurant accounts or claiming menus.

1. In Supabase Dashboard → Authentication → Users, create/invite the restaurant owner's email. If email invitation is used, the owner completes the invite.
2. Copy that user's UUID from Authentication → Users.
3. Open SQL Editor and run this example, changing values:
   ```sql
   insert into public.restaurants (name, slug, tagline, description, address, whatsapp)
   values ('Royal Bites', 'royal-bites', 'A taste worth remembering',
           'Fresh food, prepared with care.', 'Patna, Bihar', '919876543210')
   returning id;
   ```
4. Copy the returned restaurant UUID and the owner's Auth user UUID. Then run:
   ```sql
   insert into public.restaurant_members (restaurant_id, user_id, role)
   values ('RESTAURANT-UUID-HERE', 'OWNER-AUTH-USER-UUID-HERE', 'owner');
   ```
5. The owner signs in at `/admin.html`. Each restaurant has its own slug and menu URL.

To add another restaurant, repeat the process with a different owner and unique slug.

## 4. Add site files to GitHub from Termux
Unzip this project, then in Termux:
```sh
pkg update -y
pkg install git gh unzip -y
cd ~/storage/downloads
unzip digital-menu-pro.zip
cd digital-menu-pro
git init
git add .
git commit -m "Initial Digital Menu Pro"
gh auth login
gh repo create digital-menu-pro --public --source=. --remote=origin --push
```
If `gh` is unavailable, create an empty GitHub repository in the browser, then:
```sh
git remote add origin https://github.com/YOUR-USERNAME/digital-menu-pro.git
git branch -M main
git push -u origin main
```

Before pushing, edit `config.js` with your project URL and anon/publishable key. The public anon key is not a secret. Never place a service-role key in this file or commit it anywhere.

## 5. Deploy on Cloudflare Pages
1. Open https://dash.cloudflare.com/ → Workers & Pages → Create → Pages → Connect to Git.
2. Select your GitHub repository.
3. Framework preset: None. Build command: leave blank. Build output directory: `/`.
4. Deploy. Your website will get a `pages.dev` address.
5. `config.js` is included in the repository and will be deployed automatically. It contains only the public anon/publishable key. Do not put any service-role key in it.

Your pages:
- Customer: `https://YOUR-SITE.pages.dev/?slug=royal-bites` (or `/menu.html?slug=royal-bites` if you rename index.html to menu.html)
- Admin: `https://YOUR-SITE.pages.dev/admin.html`

## 6. Connect the NFC card
1. Open the customer menu URL for the restaurant, for example `https://YOUR-SITE.pages.dev/?slug=royal-bites`.
2. Install/open NFC Tools.
3. Write → Add a record → URL/URI.
4. Paste the full customer menu URL and tap Write.
5. Test by tapping the card with another NFC-capable phone.

## 7. Connect the printed QR code
- If the QR area is blank, generate a QR image containing the same customer menu URL and print it.
- If an existing static QR is printed, scan it and inspect the URL. A static QR cannot be rewritten. If it already points to a URL you control, configure that URL to redirect to the restaurant menu. If it points to a third-party URL you cannot edit, you must print a replacement QR or cover it with a new one.
- If it is a dynamic QR, update the destination in the QR provider dashboard.
- NFC and QR should resolve to the same customer menu URL.

## 8. Add food photos
The current starter supports publicly accessible image URLs. Paste an image URL into the food item's Image URL field. For a more complete setup, add a private-owner upload flow with Supabase Storage and storage policies before allowing arbitrary uploads.

## Security notes
- Never put the Supabase `service_role` key in HTML/JS or GitHub.
- The anon/publishable key is designed to be public; RLS policies protect the data.
- Disable public signups in Supabase Auth if you only create/invite owners yourself.
- Use strong owner passwords and enable email verification.
- Test with two separate owner accounts: each should only see and edit its own restaurant.
- The starter admin panel edits profile and food items. Restaurant/category creation and owner provisioning are currently performed by you in Supabase Dashboard/SQL Editor.
- Before commercial launch, add platform-admin UI, image upload with storage RLS, audit logs, backups, and rate limiting.
