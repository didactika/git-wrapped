# Privacidad y acceso

## Tres capas de datos

| Capa | Qué contiene | Dónde se calcula | Dónde queda |
|---|---|---|---|
| Pública | Contribuciones a repositorios públicos, de todas las personas | Durante la compilación | En el artefacto de Pages. No en git. |
| Personal | Todo lo que una persona puede leer, también lo privado | En su navegador, tras pegar un token de solo lectura | En ningún sitio. Solo memoria. |
| Interna | Varias fuentes unidas por persona, con cifrado opcional | Durante la compilación, en su propio entorno | Archivos cifrados, una clave por persona |

## Instancias públicas

La compilación pública lee solo repositorios públicos (`visibility: public`) y el sitio lo indica: la información privada se oculta por protección. Cualquiera puede encontrar el Wrapped público de una persona. No hay clasificación de personas. Para retirar a alguien, añada su usuario a `exclude`.

## Datos personales en el navegador

En la portada, **Cargar mis datos privados** pide un token de GitHub de solo lectura. El navegador llama a la API directamente, construye el Wrapped al momento y guarda el token solo en memoria. No se envía nada a ningún otro servidor y no se guarda nada.

## Enlaces personales cifrados

Con `encrypt: true`, los datos de cada persona se cifran con AES-GCM usando una clave derivada de un secreto maestro y de su identificador. El sitio publica solo texto cifrado, con nombres de archivo que no revelan a quién pertenecen y sin lista de personas. Cada persona abre su enlace, `https://su-sitio/#u=<archivo>&k=<clave>`: lo que va después de `#` nunca se envía al servidor.

```sh
WRAPPED_MASTER_KEY=<43 caracteres en base64url> git-wrapped build --config config/wrapped.yml --out dist --keys-out .wrapped/keys.json
```

`keys.json` contiene los enlaces personales. Distribúyalos de forma privada y no publique nunca ese archivo. Si no se define `WRAPPED_MASTER_KEY`, se genera una clave maestra aleatoria nueva en cada compilación.

Con `--keys-out` la compilación escribe además `worker-accounts.json` junto a `keys.json`: las cuentas de cada persona y su clave, para el servicio de claves descrito en [Inicio de sesión](authentication.md). No lo publique nunca.

## Qué no se publica nunca

Direcciones de correo ni nada de repositorios privados en una instancia pública. Los mensajes de commit no se publican como texto: solo aparecen las palabras más frecuentes y el título del commit más grande de cada persona.