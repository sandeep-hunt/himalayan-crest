# himalayan-crest

Website and CMS for Crest Himalaya Treks & Expeditions.

| Folder | What |
|---|---|
| [Archive/](Archive/) | The public website (Vite, plain JS). Reads its content from the CMS API. |
| [crest-cms/](crest-cms/) | Laravel 12 CMS: admin panel at `/admin` and the content API. Local setup in [crest-cms/README.md](crest-cms/README.md). |
| [scripts/build-deploy.sh](scripts/build-deploy.sh) | Builds the upload packages for cPanel. |

**Deploying / updating the live site:** see [DEPLOYMENT.md](DEPLOYMENT.md).
