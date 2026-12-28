---
title: "Añadir un idioma"
summary: "Añada un idioma al sitio, tradúzcalo y ofrézcalo a las personas visitantes."
order: 60
---


El sitio se entrega en inglés y español y elige el idioma según el navegador, con un selector para cambiarlo. Los números, las fechas y los plurales usan `Intl`.

## Añadir un idioma

1. `git-wrapped i18n new fr` copia `en.json` como `fr.json` en `packages/web/src/locales`.
2. Traduzca los valores. Conserve las claves y los `{marcadores}`. Las claves de plural terminan en `_one` y `_other`.
3. Añada `fr` a `languages` en su configuración y vuelva a compilar.

Un idioma incompleto recurre al inglés cadena a cadena. Las pruebas fallan si un idioma tiene claves que el inglés no tiene, o le faltan algunas que sí tiene, de modo que un idioma nunca se publica a medias.

## Nombres de sus propias reglas

Las insignias y los arquetipos propios llevan su nombre por idioma (`name: { en: ..., fr: ... }`). Si falta el idioma, se usa el inglés y, después, el identificador.