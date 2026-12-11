# Test locally

Must have Node.js and npm installed on your machine.

In the root of the project run

    npm install

    npm run build

Enter the address [about:debugging#/runtime/this-firefox](about:debugging#/runtime/this-firefox) in Firefox.

Click Load Temporary Add-on, and select the manifest.json file located in the dist folder in your root directory.

The extension should now be loaded.

# Store screenshots

    npm run promo

makes the Chrome Web Store and Firefox Add-ons screenshots and promo tiles in build/promo (see [docs/promo.md](docs/promo.md)).
