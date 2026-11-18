# Media architecture

Images are optional. Account registration and cafe onboarding accept no upload, and staff, customer, branch, menu, and category workflows must allow records without photos. Keep media URL fields optional or nullable, including `avatarUrl`, `logoUrl`, and `coverImageUrl`. The account interface uses generated initials when an image is unavailable.

Cloudinary is the planned provider for application images. The current milestone keeps Firebase Storage initialization available and introduces no upload dependency. Cafe setup works without uploading or configuring image assets.

Before adding uploads, establish tenant authorization, signed uploads issued by a trusted server, file type and size validation, and ownership checks for replacements and deletion. Store the provider asset reference alongside the optional delivery URL when lifecycle management is implemented. Updates should recover safely from partial upload or database failures, retire replaced assets, and remove orphaned assets. Cloudinary secrets belong on the server.
