export const studio = {
  email: 'hola@colormural.cl',
  phone: '+569 41675960',
  instagram: 'https://www.instagram.com/colormuralchile/',
};

export const phone = studio.phone.replaceAll(' ', '');
export const whatsapp = 'https://wa.me/' + phone.slice(1);

export const links = [
  ['inicio', 'Inicio'],
  ['proyectos', 'Proyectos'],
  ['servicios', 'Servicios'],
  ['proceso', 'Proceso'],
  ['sobre', 'Sobre nosotros'],
  ['contacto', 'Contacto'],
];
