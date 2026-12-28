export const studio = {
  email: 'hola@colormural.cl',
  phone: '+569 41675960',
  instagram: 'https://www.instagram.com/colormuralchile/',
};

export const phone = studio.phone.replaceAll(' ', '');
export const comunas = [
  'Vitacura',
  'Las Condes',
  'Lo Barnechea',
  'La Reina',
  'Providencia',
  'Ñuñoa',
  'San Miguel',
  'Santiago',
] as const;
export const coverage = ['Santiago de Chile', 'Chile', ...comunas];
export const quotePath = '/cotizar-mural/';
export const areas = new Intl.ListFormat('es-CL').format(
  comunas.map((name) => (name === 'Santiago' ? 'Santiago Centro' : name))
);
export const whatsapp = 'https://wa.me/' + phone.slice(1);

export const links = [
  ['inicio', 'Inicio'],
  ['proyectos', 'Proyectos'],
  ['servicios', 'Servicios'],
  ['proceso', 'Proceso'],
  ['sobre', 'Sobre nosotros'],
  ['contacto', 'Contacto'],
];
