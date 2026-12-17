# Pruebas del sitio y la agenda

Prueba E2E con [Playwright](https://playwright.dev/) (`playwright-core`) sobre el Chrome instalado. Cubre los botones «Escolher horário» del sitio, los parámetros `?pacote` y `?servico` de la agenda, la reserva con el paquete en la nota y el mensaje de WhatsApp.

## Requisitos

- Node.js 20+
- Google Chrome instalado (o `CHROME_PATH` con la ruta al ejecutable)

## Uso

```powershell
cd tests
npm install
npm test
```

Las capturas se guardan en `tests/shots/` (ignorada por git). El servidor de prueba sirve la raíz del repositorio en `127.0.0.1` con un puerto efímero.
