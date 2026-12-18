from django.urls import path
from . import auth_views, views

urlpatterns = [
    path("auth/login/", auth_views.login_view, name="auth-login"),
    path("auth/logout/", auth_views.logout_view, name="auth-logout"),
    path("auth/me/", auth_views.me_view, name="auth-me"),
    path("products/", views.product_collection, name="product-collection"),
    path("products/<int:pk>/", views.product_detail, name="product-detail"),
    path("products/<int:pk>/stock/", views.adjust_stock, name="adjust-stock"),
    path("orders/", views.order_collection, name="order-collection"),
    path("orders/export.csv", views.orders_export_csv, name="orders-export-csv"),
    path("movements/", views.movement_collection, name="movement-collection"),
]