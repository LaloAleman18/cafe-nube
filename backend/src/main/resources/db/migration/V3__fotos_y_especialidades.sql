update products as p
set image = fotos.ruta
from (values
    (4, 'Americano', '/media/americano.jpg'),
    (5, 'Pan de chocolate', '/media/chocolate.jpg'),
    (6, 'Sándwich de queso', '/media/sandwich.jpg')
) as fotos(id, nombre, ruta)
where p.id = fotos.id and p.name = fotos.nombre and p.image = '';

insert into products(category_id, name, description, image, price, available)
select c.id, carta.nombre, carta.descripcion, carta.imagen, carta.precio, true
from (values
    (1, 'Latte frío', 'Espresso sobre hielo con leche fría.', '/media/frio.jpg', 62),
    (2, 'Galleta de chocolate', 'Galleta de mantequilla con trozos de chocolate oscuro.', '/media/galleta.jpg', 38),
    (3, 'Ensalada de la casa', 'Hojas verdes, aguacate, garbanzos y verduras frescas.', '/media/ensalada.jpg', 95)
) as carta(categoria, nombre, descripcion, imagen, precio)
join categories c on c.id = carta.categoria
where not exists (select 1 from products p where p.name = carta.nombre);
