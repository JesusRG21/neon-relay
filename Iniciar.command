#!/bin/zsh
cd -- "${0:A:h}"
if ! command -v node >/dev/null 2>&1; then
  print 'Instala Node.js 22 o superior y vuelve a abrir este archivo.'
  read '?Pulsa Enter para cerrar…'
  exit 1
fi
if [[ ! -d node_modules ]]; then
  npm ci || exit 1
fi
print 'Abre http://localhost:3001 en tu navegador. Usa Ctrl+C para detener el juego.'
npm start
read '?Pulsa Enter para cerrar…'
