# Hybrid Athlete Tracker

Workout log for the hybrid lifting and running plan. Live at https://anepaul.github.io/workout-tracker/

- Works offline and can be added to the iPhone Home Screen (Safari > Share > Add to Home Screen).
- Workouts are stored on each device. Use the Data tab to export or import a JSON backup.

## Editing styles

`app.css` is built from `src/input.css` with Tailwind. After changing classes in `index.html`, rebuild it:

```
npx tailwindcss@3 -c tailwind.config.js -i src/input.css -o app.css --minify
```

Then bump `CACHE` in `sw.js` if you add or rename files, so installed copies pick them up.
