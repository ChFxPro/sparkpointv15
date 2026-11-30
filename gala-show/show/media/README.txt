Put the show's videos, trip photos and sponsor logos in this folder.

The deck looks for these names out of the box (change them in the editor, E):

  World-of-Connections-Build-In-1440p30.mp4    plays once when the first loop page opens
  World-of-Connections-Loop-1440p30.mp4        the holding loop
  World-of-Connections-Build-Out-1440p30.mp4   plays when you move on from the loop
  highlights-1.mp4                         the "A year in pictures" video
  trips/<trip>/promo.mp4                   each featured trip's film
  trips/<trip>/<still>.webp                the photo on that trip's page (optional)

<trip> is the trip's id from the Gala trip kit: greece, iceland, cortona,
scotland, south-africa. The films and stills come from each trip's promo
pack (Branding/Gala/WorldOfConnections/trips/<trip>/pack/). Copy the film
in as promo.mp4. For the stills, run `npm run stills` in gala-show/: it
copies each featured trip's hero still here and puts its credit (from the
pack's stills.json) on the trip page. Most stills are Creative Commons and
must be shown with that credit; if you swap a photo by hand, fill in the
trip page's "Photo credit" from the pack's stills.json or LICENSES.md.

The three loop files come from the 3D render of the World of Connections
title (Deco doors in the build-in and build-out). Use the .mp4 files: Chrome
can't play ProRes .mov masters. Until they are here, the loop page shows the
lockup as a still. The older An Atlas of Wonders renders (Atlas-of-Wonders-*)
in the "SP Gala 26" drive must not be used.

In the editor, "Check media files" lists anything the show can't find.
