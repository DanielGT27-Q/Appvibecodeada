// Necesario para que el código de las rutas +api (y sus secretos) no entre en la app.
const { getDefaultConfig } = require('expo/metro-config');

module.exports = getDefaultConfig(__dirname);
