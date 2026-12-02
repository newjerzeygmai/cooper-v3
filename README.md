# Records Explorer v4

## Put this version on your existing GitHub page

1. Keep this package on your computer. Open your existing GitHub repository.
2. Replace the repository's **index.html** with **index.html from this package**, then commit the change. Leave your other files alone.
3. Once GitHub Pages has updated, open your usual page and refresh it. The title should be **Records Explorer** and the first button should say **Connect & get records**.

The registered callback and app client ID from the saved previous version are retained. No new app registration is required just to replace this file at the same address. Changing the address would require checking the registered callback.

## Use it

- Choose the button next to the task you want. If login is needed, sign in and that task continues automatically.
- **Get records** attempts patient-scoped types advertised by the server, observation/care-plan categories, all returned pages and referenced records. Stopped and cancelled orders are not filtered out.
- **Get pictures & files** discovers document/media/report links and downloads available attachments. It keeps original bytes, including images, PDF, XML, HTML and RTF. It also examines decoded HTML/XML for embedded file links and inline images. It shows image attachments without guessing whether they are a wound photograph, a scanned page or another kind of image.
- **Map connections** shows outgoing and incoming links, exact JSON paths, identifier systems/values, external namespaces and attachment outcomes. Request URLs and server capability declarations stay separate from record fields.
- **Check an identifier** searches the imported/live records and follows matching known references. Numeric searches can also use the previous app's encounter/order tools.
- **Compare saved pulls**: select old and new JSON files under Open saved files, oldest first, and click Import selected JSON files. Then click Compare files. It lists added resources, items not returned, exact changed fields and changed attachment payloads.
- **Inspect responses** displays response groups with full bodies and the headers the browser exposes. An external link is listed separately and never receives your API bearer token.
- **Download everything** saves a dated TAR archive with records.json, original attachment files, a file index and the latest comparison if present. Individual JSON and attachment downloads remain available.

All dates is the default. To choose a date window, uncheck All available dates and open Advanced tools to enter the dates. All older detailed tools remain in that collapsed section.

## Resume and local storage

Work is checkpointed in this browser's IndexedDB on this device. Tokens and the PKCE verifier are excluded from those checkpoints. The short-lived login verifier/state are held in sessionStorage for the login round trip and removed during the callback. Use **Clear saved work** to remove the app's checkpoint.

If a connection expires, choose Resume saved work and log in again. Successful responses from the same run can be reused; failed or unfinished work can continue. A new Get records run makes fresh requests rather than replaying an older pull. Previous live data is kept as a comparison snapshot before that new run.

Downloads use timestamps to avoid reusing the same download filename. There are no fixed total request, record, page, attachment, field-difference or link-depth cutoffs. Actual browser memory/disk capacity, server permissions, rate limits and login expiry still apply. A server rate-limit response is retained and retried after its wait interval; Stop remains available.

## FHIR versions

Connection settings offers R4, STU3 and DSTU2. The selected server/version is connected separately and results are labelled with it. Availability and app permissions depend on the actual server and registration. Download or clear the current work before switching versions. Identifier values are not assumed interchangeable between versions.

## Imported service exports

When an imported export contains multiple services and app-added IDs, the app can make a source-specific comparison view from explicit source URLs matching the selected FHIR server. It resolves those mapped IDs and separates app-added metadata. The complete original input and a transformation report are retained separately in the downloaded results. It does not treat app-generated queries or identity-service IDs as hospital-record fields.

## Additional portal retrieval

Links to MyChart Takeout, EHR-Import and open_epic are under Additional retrieval methods. Their portal-session collectors are separate programs; they are not embedded in this file. A GitHub-hosted page cannot directly access another website's signed-in portal session. Import supported JSON output for local mapping/comparison. This version does not promise access to a particular operative photograph or run monitoring while the page is closed.

## Public source

The replacement file contains no hard-coded clinician/staff names or patient record data. Personal catalogs are loaded locally. There are no analytics, external JavaScript dependencies, record uploads or client secrets. The page requests search engines not to index it; that request is not access control. Earlier public commits or previously cached copies are not changed by replacing the current index.html.

## Validation

See VALIDATION.md. Functional tests use controlled responses plus the user's existing export structure. The live hospital login, live server responses and the live page layout have not been verified for this new build. The previous public page could not be fetched during preparation, so this build was based on the saved v3 source. Nothing has been committed or published to the user's GitHub repository during preparation.
