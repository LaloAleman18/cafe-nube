create table accounts (
 id bigint generated always as identity primary key, email varchar(200) not null unique,
 hash text not null, role text not null check(role in ('ADMIN','EMPLOYEE','CUSTOMER')), active boolean not null default true
);
create table categories (id bigint generated always as identity primary key, name varchar(80) not null unique);
create table products (
 id bigint generated always as identity primary key, category_id bigint not null references categories,
 name varchar(100) not null, description varchar(400) not null, image varchar(500) not null default '',
 price numeric(9,2) not null check(price>0), available boolean not null
);
create table orders (
 id bigint generated always as identity primary key, customer_id bigint not null references accounts,
 request_id uuid not null, mode text not null check(mode in ('PICKUP','DINE_IN')), table_number int check(table_number between 1 and 999),
 status text not null default 'RECEIVED' check(status in ('RECEIVED','PREPARING','READY','DELIVERED','CANCELLED')),
 created_at timestamptz not null default now(), unique(customer_id,request_id)
);
create table order_lines (
 order_id bigint not null references orders, product_id bigint not null references products,
 name text not null, price numeric(9,2) not null, quantity int not null check(quantity between 1 and 99),
 primary key(order_id,product_id)
);
create index orders_customer_date on orders(customer_id,created_at);
create index orders_date on orders(created_at);

