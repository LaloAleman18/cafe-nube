insert into categories(name) values ('Café'),('Panadería'),('Cocina');
insert into products(category_id,name,description,image,price,available) values
(1,'Latte de la casa','Espresso doble, leche al vapor y una capa suave de espuma.','/media/latte.jpg',58,true),
(2,'Croissant de mantequilla','Hojaldre dorado y crujiente, horneado cada mañana.','/media/croissant.jpg',52,true),
(3,'Tostada de aguacate','Pan de masa madre con aguacate, limón y aceite de oliva.','/media/toast.jpg',89,true),
(1,'Americano','Espresso de la casa con agua caliente.','',42,true),
(2,'Pan de chocolate','Masa hojaldrada con chocolate semiamargo.','',55,true),
(3,'Sándwich de queso','Pan tostado con queso fundido y jitomate.','',78,true);

