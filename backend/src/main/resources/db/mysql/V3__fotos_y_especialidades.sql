update products set image='/media/americano.jpg' where id=4 and image='';
update products set image='/media/chocolate.jpg' where id=5 and image='';
update products set image='/media/sandwich.jpg' where id=6 and image='';
insert into products(category_id,name,description,image,price,available) values
(1,'Latte frío','Espresso sobre hielo con leche fría.','/media/frio.jpg',62,true),
(2,'Galleta de chocolate','Galleta de mantequilla con trozos de chocolate oscuro.','/media/galleta.jpg',38,true),
(3,'Ensalada de la casa','Hojas verdes, aguacate, garbanzos y verduras frescas.','/media/ensalada.jpg',95,true);
