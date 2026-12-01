# Ассеты и лицензии

## Иконки построек

Постройки пещеры нарисованы иконками **Font Awesome Free 6.5.2**.

- Сайт: https://fontawesome.com
- Пакет: https://www.npmjs.com/package/@fortawesome/fontawesome-free
- Лицензия иконок: **CC BY 4.0** — https://creativecommons.org/licenses/by/4.0/
- Использованы иконки: chess-rook, landmark, house-medical, landmark-dome, hammer,
  wheat-awn, droplet, stairs, shield-halved, gem, fire-flame-curved, warehouse.
- Path-данные лежат в [`src/scenes/iso/icon-data.ts`](../../scenes/iso/icon-data.ts:1).
  Иконки перекрашены градиентами `iconAmber` и `iconTeal` под палитру Мории.

## Живописный фон

`src/assets/backdrops/cave-painted.webp` собран скриптом
[`scripts/make-backdrop.py`](../../../scripts/make-backdrop.py:1) из `trimcave.jpg`:
duotone, цветовые заливки, текстура скалы, вигнетка и зерно.

## Kenney (библиотека пропов)

В `src/assets/kenney` остаются бесплатные ассеты Kenney (CC0 1.0 Universal).
Сейчас они не выводятся на сцену, но сохранены как библиотека для будущих пропов.

- **Isometric Miniature Farm** — https://kenney.nl/assets/isometric-miniature-farm
- **Isometric Miniature Dungeon** — https://kenney.nl/assets/isometric-miniature-dungeon
- **Isometric Miniature Bases** — https://kenney.nl/assets/isometric-miniature-bases

Лицензия: **Creative Commons CC0 1.0 Universal**
https://creativecommons.org/publicdomain/zero/1.0/

Исходники уменьшены до 50% (128×256 px), переведены в WebP и тонированы под Морию.

## Своя графика

Животные, вода, кристаллы, факелы, сарай, колодец, изгороди и грядки нарисованы
в SVG в [`src/scenes/iso/FarmArt.tsx`](../../scenes/iso/FarmArt.tsx:1) и
[`src/scenes/FarmScene.tsx`](../../scenes/FarmScene.tsx:1).

## Референс

Композиция и плотность сцены вдохновлены фермерскими изометрическими играми.
Чужие ассеты и изображения из референса не копировались и не используются.
