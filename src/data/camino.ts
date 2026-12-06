export type CaminoRoute = { id: string; name: string; cities: string[] };

// Major towns and common starting points only. This is NOT an official stage list.
// It was written from general knowledge, so check it against an official pilgrim
// source before launch. To change it, edit the lines below: each route has a name
// and a list of towns in walking order.
export const CAMINO_ROUTES: CaminoRoute[] = [
  {
    id: 'frances',
    name: 'Camino Francés',
    cities: [
      'Saint-Jean-Pied-de-Port',
      'Roncesvalles',
      'Pamplona',
      'Logroño',
      'Burgos',
      'León',
      'Astorga',
      'Ponferrada',
      'Sarria',
      'Santiago de Compostela',
    ],
  },
  {
    id: 'portugues',
    name: 'Camino Portugués',
    cities: [
      'Lisboa',
      'Santarém',
      'Coimbra',
      'Porto',
      'Barcelos',
      'Ponte de Lima',
      'Valença',
      'Tui',
      'Pontevedra',
      'Padrón',
      'Santiago de Compostela',
    ],
  },
  {
    id: 'norte',
    name: 'Camino del Norte',
    cities: [
      'Irún',
      'San Sebastián',
      'Bilbao',
      'Santander',
      'Gijón',
      'Avilés',
      'Ribadeo',
      'Santiago de Compostela',
    ],
  },
  {
    id: 'primitivo',
    name: 'Camino Primitivo',
    cities: ['Oviedo', 'Lugo', 'Melide', 'Santiago de Compostela'],
  },
  {
    id: 'ingles',
    name: 'Camino Inglés',
    cities: ['Ferrol', 'A Coruña', 'Pontedeume', 'Betanzos', 'Sigüeiro', 'Santiago de Compostela'],
  },
  {
    id: 'plata',
    name: 'Vía de la Plata',
    cities: [
      'Sevilla',
      'Mérida',
      'Cáceres',
      'Salamanca',
      'Zamora',
      'Ourense',
      'Santiago de Compostela',
    ],
  },
  {
    id: 'fisterra',
    name: 'Camino a Fisterra y Muxía',
    cities: ['Santiago de Compostela', 'Negreira', 'Fisterra', 'Muxía'],
  },
];