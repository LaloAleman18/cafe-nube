create table accounts (
 id bigint auto_increment primary key, email varchar(200) not null unique,
 hash text not null, role varchar(16) not null check(role in ('ADMIN','EMPLOYEE','CUSTOMER')), active boolean not null default true
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_bin;
create table categories (id bigint auto_increment primary key, name varchar(80) not null unique) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_bin;
create table products (
 id bigint auto_increment primary key, category_id bigint not null,
 name varchar(100) not null, description varchar(400) not null, image varchar(500) not null default '',
 price numeric(9,2) not null check(price>0), available boolean not null, foreign key(category_id) references categories(id)
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_bin;
create table orders (
 id bigint auto_increment primary key, customer_id bigint not null,
 request_id char(36) not null, mode varchar(16) not null check(mode in ('PICKUP','DINE_IN')), table_number int check(table_number between 1 and 999),
 status varchar(16) not null default 'RECEIVED' check(status in ('RECEIVED','PREPARING','READY','DELIVERED','CANCELLED')),
 created_at datetime(6) not null default current_timestamp(6), unique(customer_id,request_id), foreign key(customer_id) references accounts(id)
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_bin;
create table order_lines (
 order_id bigint not null, product_id bigint not null,
 name text not null, price numeric(9,2) not null, quantity int not null check(quantity between 1 and 99),
 primary key(order_id,product_id), foreign key(order_id) references orders(id), foreign key(product_id) references products(id)
) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_bin;
create index orders_customer_date on orders(customer_id,created_at);
create index orders_date on orders(created_at);

