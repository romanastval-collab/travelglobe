# Travel Lights

Глобус стран и городов, где вы были: путь по годам, рекорды, фото по геометкам, планы и места «Хочу», карточки «Поделиться».

**Открыть:** https://romanastval-collab.github.io/travelglobe/

## Как поставить на iPhone
1. Откройте ссылку в **Safari**.
2. Нажмите «Поделиться» → **«На экран „Домой“»**.
3. Запускайте с иконки — приложение откроется на весь экран и работает без интернета (кроме поиска мест).

Данные хранятся только на телефоне. Резервная копия — во вкладке «Профиль» → «Данные»: «Сохранить копию» / «Восстановить из копии».

## Источники и лицензии

Короткий список виден в приложении внизу вкладки «Профиль», полный — там же под строкой «Источники и лицензии».

| Что | Источник | Лицензия и подпись |
|---|---|---|
| Границы стран, контуры, ледники, подписи | [Natural Earth](https://www.naturalearthdata.com/) (через [world-atlas](https://github.com/topojson/world-atlas)) | Общественное достояние, подпись не обязательна |
| Высоты суши и дна (`img/hl6*.webp`) | NOAA National Centers for Environmental Information, ETOPO 2022 15 Arc-Second Global Relief Model, [doi:10.25921/fd45-gt74](https://doi.org/10.25921/fd45-gt74) | Общественное достояние (работа правительства США) |
| Подробный рельеф Альп, Гималаев и Анд (`img/pk/`) | [Copernicus DEM](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM) (WorldDEM-30 / GLO-30) | Подпись обязательна, дословно: «Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved». «The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.» |
| Снимки Земли для карточек «Поделиться» и огни городов | NASA Blue Marble и Black Marble; текстуры из [three-globe](https://github.com/vasturiano/three-globe) | Снимки NASA — общественное достояние; three-globe — MIT, `img/LICENSE-three-globe.txt` |
| Население стран (`data/population.json`) | ООН, Department of Economic and Social Affairs, Population Division, World Population Prospects | CC BY 3.0 IGO |
| Флаги (`img/flags-svg/`) | [flag-icons](https://github.com/lipis/flag-icons), © 2013 Panayiotis Lipiridis | MIT, `img/flags-svg/LICENSE` |
| Шрифт Manrope (`fonts/`) | © 2018 The Manrope Project Authors | SIL Open Font License 1.1, `fonts/manrope-OFL.txt` |
| Подсказки поиска | [Photon](https://photon.komoot.io/) (komoot) | Данные — © участники OpenStreetMap, ODbL |
| Поиск по Enter | [Nominatim](https://nominatim.openstreetmap.org/) | Данные — © участники OpenStreetMap, [ODbL](https://www.openstreetmap.org/copyright) |
| Русские названия городов и достопримечательностей в поиске | [Википедия](https://ru.wikipedia.org/) (MediaWiki API) | Тексты Википедии — CC BY-SA 4.0 |

Данные OpenStreetMap: © участники OpenStreetMap, доступны по лицензии Open Database License — https://www.openstreetmap.org/copyright.
Подробности о рельефе и огнях — `img/CREDITS-relief.txt`.
