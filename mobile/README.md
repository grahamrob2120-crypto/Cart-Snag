# Cart Snag store alerts

Run npm ci, npm test and npx expo prebuild from mobile. Use npm run android or npm run ios on a connected physical phone with the corresponding native SDK and development signing configured. Expo Go cannot test this background task. The existing shopping website opens separately.

Subscribers sign in with Cart Snag email and password. Choose Canada or USA, enable notifications and background location, and refresh when changing areas. The phone registers up to 20 mapped supermarkets or wholesale grocery locations within 12 km. Approximate coordinates rounded to two decimals go to Overpass on setup and refresh. No GPS trace is submitted to Supabase. Membership checks require connectivity. Secure storage is accessible after the first unlock. Disabling alerts clears the store list and unregisters regions.

An entry within 110 m opens a notification, with a 30-minute cooldown after the previous notification and an exit required before another one. Tap to view a supported retailer page or a Google coupon search. This does not aggregate or clip coupons. Alerts may arrive late or fire near adjacent stores. Android users must reopen after app termination.

Before release, validate on both locked devices with valid and expired memberships, disabled notifications, background restrictions, offline mode, repeat visits, sign-out and permission revocation. Confirm retailer links, map coverage and store branding. Provision map capacity for rollout, confirm package IDs and signing, add final icon and complete store location disclosures before distribution.
