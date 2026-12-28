---
title: "El Wrapped"
summary: "Qué contiene la historia, qué pantallas recibe una persona, los detalles dentro de la historia, el sonido, los arquetipos y las insignias."
order: 20
---

El Wrapped es el resumen del año de una persona para un periodo. Es una historia animada en formato 9:16 que se reproduce como las historias de una red social: avanza sola, se puede pulsar para ir adelante o atrás, pausar y abrir detalles.

## Las pantallas

Un Wrapped tiene hasta 23 pantallas en seis actos. Una pantalla existe solo cuando hay datos para ella: una persona sin pipelines no recibe la pantalla de entrega, y una persona con poco historial no recibe la huella.

| Acto | Pantalla | Aparece cuando |
|---|---|---|
| Su trabajo | Apertura | Siempre |
| | Commits | Hay al menos un commit |
| | Líneas | Se añadieron o borraron líneas |
| | Calendario | Hay al menos un día activo |
| | Racha | La racha más larga es de dos días o más |
| | Su commit más grande | Se conoce un commit más grande |
| Su ritmo | Reloj de 24 horas | Al menos cinco commits |
| | Cronotipo | Al menos cinco commits |
| | Su palabra | Al menos tres palabras frecuentes |
| Su código | Lenguajes | Al menos dos lenguajes |
| | Repositorios | Al menos un repositorio |
| | Entrega | Las fuentes informan de pipelines |
| Su impacto | Personas alcanzadas, Alcance en el mundo, Su plugin más usado, Su código no duerme | La persona tiene datos de impacto (edición Team, véase [Ediciones](page:concepts/editions)) |
| Su gente | Red de colaboración | Al menos dos colaboradores |
| | Revisiones | Hay revisiones dadas o recibidas |
| Usted y el equipo | Su crecimiento | El periodo tiene dos mitades que comparar |
| | Su arquetipo | Al menos cinco commits |
| | Insignias | Al menos cinco commits |
| | Su huella | Al menos 20 commits |
| | Compartir | Siempre |

## Moverse por la historia

| Acción | Resultado |
|---|---|
| Pulsar el borde derecho o izquierdo, usar las teclas de flecha, deslizar o usar las flechas bajo la historia | Pantalla siguiente o anterior |
| Espacio, o el botón de pausa | Pausar y reanudar |
| F, o el botón de pantalla completa | Pantalla completa. Escape la abandona. |
| Inicio y Fin | Primera y última pantalla |
| Los botones de año sobre la historia | El Wrapped de otro año |
| El botón de compartir | Guarda la pantalla actual como una imagen de 1080 píxeles de ancho, o abre el menú de compartir de su dispositivo si lo tiene |

La historia también se pausa mientras el puntero está sobre ella y mientras hay un detalle abierto. Si su sistema pide reducir el movimiento, la historia no avanza sola.

## Detalles dentro de la historia

La mayoría de las pantallas se pueden explorar. Un día del calendario, un mes, una hora del reloj, un lenguaje, un repositorio, su commit más grande, una persona de su red, una palabra, un rasgo de su arquetipo o una insignia abre sobre la historia una hoja con su detalle: cómo se compara con el resto de su año, los días de alrededor y los elementos siguiente y anterior. La hoja tiene flechas para pasar al elemento anterior o siguiente y un botón para cerrar. Mientras está abierta, la historia queda en pausa. La pista pequeña bajo la historia indica qué se puede pulsar en cada pantalla.

## Sonido

La historia tiene una banda sonora que el navegador genera al momento, sin archivos de audio. Está siempre activa y no hay interruptor para ella: empieza con su primer clic, pulsación de tecla o toque, porque los navegadores no permiten el sonido antes de uno, y desde entonces sigue la pantalla en la que usted está. Cada pantalla tiene su propio carácter, y la tonalidad y el tempo siguen a su arquetipo. La música se pausa mientras la pestaña está oculta y se reanuda al volver. Los toques y las flechas añaden sonidos breves.

## Arquetipos y modificadores

Cada persona recibe un arquetipo, el que mejor encaja con las cifras de su periodo: constancia, colaboración, ritmo nocturno y escala de los cambios. Se añade un modificador cuando se cumple su condición.

| Arquetipos | Modificadores |
|---|---|
| Bisturí, Cartógrafo, Catedral, Jardinero, Faro, Bombero, Alquimista, Relojero, Tormenta, Puente | de noche, de madrugada, constante, de ráfagas, relámpago, políglota |

Puede añadir sus propios arquetipos y cambiar la puntuación de los incluidos (véase [Reglas](page:reference/rules)).

## Insignias

Una insignia se obtiene al cumplir una regla: 30 días seguidos, un commit a las 12:21, más de 10 000 líneas borradas. Cada una tiene una rareza: común, rara, épica o legendaria. La rareza puede fijarse en la regla o calcularse según cuántas personas de la instancia la obtienen. Una insignia que no ha obtenido muestra cuánto le falta cuando se puede medir. Algunas insignias son secretas hasta obtenerlas y otras son solo de la edición Team. Las insignias incluidas se enumeran en [Reglas](page:reference/rules#insignias-incluidas).

## Años

Cuando hay datos de más de un año, puede elegir el año en la portada y sobre la historia. La portada muestra el año en cifras y la línea de tiempo; la trayectoria compara los años (véase [Explorar su trayectoria](page:guides/explore-your-journey)).
