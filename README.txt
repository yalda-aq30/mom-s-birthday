Mom's Little Universe — editable birthday website

PREVIEW
1. Unzip the project folder.
2. Open index.html in a modern browser. For best results, preview through a local static server or deploy to Vercel/Netlify so site-data.json can be fetched correctly.

EDIT THE ALBUM (NO CODING)
- Click “مدیریت آلبوم” in the Memories section.
- Click the caption under any photo and type your own text. It saves automatically.
- Drag and drop photos to reorder them. On phones, use the up/down arrows.
- Use the × button to remove a photo.
- Add more gallery photos with “انتخاب عکس‌ها”.
- Choose background music using the Music button. The selected audio is saved in this browser.
- To replace one of the two hero photos, first enable album management, then click the photo at the top and choose a replacement.
- To replace both hero photos and/or add more hero collage photos, use “تغییر / افزودن عکس‌های بالای صفحه”. The first two selected images fill the two main frames; additional selected images are added as small collage photos.

PERSISTENCE
- Changes are saved in this browser using IndexedDB and remain after refresh/reopening the site in the same browser profile.
- Browser storage is local to that browser/device. A static Vercel site cannot directly write new files into its deployed project, so changes made on one device do not automatically appear on another device.
- To publish all current photos, captions, hero photos and music for everyone: click “ذخیره نسخه سایت”. This downloads site-data.json. Put that file in the same project folder as index.html (replace an older site-data.json if present), then redeploy the folder to Vercel. Visitors on any device will load the published photos, captions and music.
- Keep a copy of site-data.json as a backup. Very large media collections may create a large JSON file.

PUBLISH
Upload the project folder to GitHub and import it into Vercel, or use Netlify Drop. No build command is needed. The site uses IndexedDB in the browser and optionally loads site-data.json from the project root.
