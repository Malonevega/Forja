# Generar el APK de FORJA

## Opción A — En la nube con GitHub (sin instalar nada)
1. Crea un repositorio nuevo y privado en github.com.
2. Sube TODO el contenido de esta carpeta (incluida la carpeta oculta `.github`).
   En web: "Add file > Upload files" arrastrando todo; o con git: `git init && git add . && git commit -m forja && git push`.
3. Ve a la pestaña **Actions > Build APK > Run workflow** (también corre solo al subir).
4. Al terminar (~5 min) abre la ejecución y descarga **FORJA-apk** (zip con `app-debug.apk`).
5. Pasa el APK al teléfono, ábralo y permite "instalar apps desconocidas".

## Opción B — En tu PC con Windows
Requisitos: Node 22, Android Studio (trae SDK y Java).
```
npm install --legacy-peer-deps
npm run build:single
npx cap sync android
npx cap open android      # Build > Build APK(s)
```
