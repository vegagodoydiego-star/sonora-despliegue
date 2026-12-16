# Cómo integrar el trabajo sin perder el historial

1. Cada integrante debe guardar y subir sus cambios reales desde su propia rama. Si solo tienen el ZIP conjunto, pueden usar Sonora_Base_Equipo.zip como primera versión limpia e identificar a los autores reales. No atribuyan commits ni fechas ficticias.
2. En GitHub Desktop, seleccionen el repositorio correcto y usen Fetch origin y Pull origin. Si la rama está vacía, creen el primer commit de la versión inicial. Revisen que el historial contenga el trabajo anterior.
3. Partiendo de la rama al día, usen Current branch, New branch y el nombre etapa-3/integracion. Si hay cambios locales, guárdenlos antes de continuar.
4. Extraigan Sonora_Entrega3.zip fuera del repositorio. Copien el contenido de sonora-mvp dentro de la carpeta del repositorio que contiene package.json. Si ya existe sonora-mvp, no creen una segunda carpeta adentro. Conserven .git, .github y cualquier aporte posterior al ZIP. Revisen los conflictos con sus compañeros antes de sobrescribir archivos modificados por ellos.
5. El ZIP nuevo excluye .env.local. Si existe una copia local antigua en modo demo, edítenla para usar NEXT_PUBLIC_DATA_MODE=api. No suban .env.local, node_modules, .next ni tokens.
6. En GitHub Desktop revisen Changes. Instalen con npm ci y comprueben npm run typecheck y npm run build. Registren un commit descriptivo, por ejemplo “Integrar compra, promociones, validación QR y modo oscuro”. Publiquen la rama y abran un pull request hacia main. Revisen y fusionen sin forzar el historial.
7. Registren en la presentación el commit que efectivamente se publica. Conserven las capturas de ramas y aportes individuales. Si el repositorio ya contiene una versión más nueva, omitan la carga de la base anterior.

## Publicar con Vercel

Importen el repositorio con la cuenta del equipo y elijan como Root Directory la carpeta con package.json. Usen el preset Next.js. El sitio necesita NEXT_PUBLIC_DATA_MODE=api y NEXT_PUBLIC_API_BASE_URL=https://sonora-producciones-backend-1.onrender.com, sin /api al final. El código ya aplica estos valores por defecto. No escriban las cuentas ni las claves ahí. Vuelvan a desplegar si cambian variables públicas.

Comprueben el enlace HTTPS en una ventana de incógnito y en el celular. Confirmen que el profesor pueda abrirlo sin entrar a Vercel. Si una llamada se bloquea por origen, comuniquen al docente la URL exacta y la operación. Para la cámara utilicen la dirección HTTPS, ya que el teléfono no accede al localhost del PC. Completen las pruebas de PRUEBAS.md en el sitio publicado.
