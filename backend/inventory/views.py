import csv
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework.decorators import api_view
from rest_framework.response import Response
from .models import Order, OrderItem, Product, StockMovement
from .serializers import OrderSerializer, ProductSerializer, StockMovementSerializer


def _require_auth(request):
    if request.method != "GET" and not request.user.is_authenticated:
        return Response({"detail": "ابتدا وارد حساب کاربری شوید."}, status=401)
    return None


@api_view(["GET", "POST"])
@transaction.atomic
def product_collection(request):
    denied = _require_auth(request)
    if denied:
        return denied

    if request.method == "GET":
        qs = Product.objects.filter(is_active=True).order_by("-updated_at")
        q = request.query_params.get("q", "").strip()
        low_stock = request.query_params.get("low_stock")
        if q:
            qs = qs.filter(Q(name__icontains=q) | Q(sku__icontains=q))
        if low_stock in ("1", "true", "True"):
            qs = qs.filter(stock__lte=5)
        return Response(ProductSerializer(qs, many=True).data)

    serializer = ProductSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=400)
    product = serializer.save()
    if product.stock > 0:
        StockMovement.objects.create(
            product=product,
            kind=StockMovement.Kind.IN,
            delta=product.stock,
            note="موجودی اولیه",
        )
    return Response(ProductSerializer(product).data, status=201)


@api_view(["PATCH"])
def product_detail(request, pk):
    denied = _require_auth(request)
    if denied:
        return denied

    product = get_object_or_404(Product, pk=pk, is_active=True)
    serializer = ProductSerializer(product, data=request.data, partial=True)
    if not serializer.is_valid():
        return Response(serializer.errors, status=400)
    serializer.save()
    return Response(serializer.data)


@api_view(["PATCH"])
@transaction.atomic
def adjust_stock(request, pk):
    denied = _require_auth(request)
    if denied:
        return denied

    product = get_object_or_404(
        Product.objects.select_for_update(), pk=pk, is_active=True
    )
    try:
        delta = int(request.data.get("delta"))
    except (TypeError, ValueError):
        return Response({"detail": "مقدار delta باید عدد صحیح باشد."}, status=400)

    if delta == 0:
        return Response({"detail": "مقدار delta نمی‌تواند صفر باشد."}, status=400)

    new_stock = product.stock + delta
    if new_stock < 0:
        return Response({"detail": "موجودی نمی‌تواند منفی شود."}, status=409)

    note = str(request.data.get("note") or ("شارژ سریع" if delta > 0 else "کاهش دستی")).strip()
    kind = StockMovement.Kind.IN if delta > 0 else StockMovement.Kind.ADJUST

    product.stock = new_stock
    product.save(update_fields=["stock", "updated_at"])
    StockMovement.objects.create(
        product=product,
        kind=kind,
        delta=delta,
        note=note[:200],
    )
    return Response(ProductSerializer(product).data)


@api_view(["GET", "POST"])
@transaction.atomic
def order_collection(request):
    denied = _require_auth(request)
    if denied:
        return denied

    if request.method == "GET":
        orders = Order.objects.prefetch_related("items__product").order_by("-created_at")[:50]
        return Response(OrderSerializer(orders, many=True).data)

    idem_key = (request.headers.get("Idempotency-Key") or "").strip() or None
    if idem_key:
        existing = Order.objects.prefetch_related("items__product").filter(
            idempotency_key=idem_key
        ).first()
        if existing:
            return Response(OrderSerializer(existing).data, status=200)

    items = request.data.get("items", [])
    if not items:
        return Response({"detail": "سبد سفارش خالی است."}, status=400)

    try:
        order = Order.objects.create(idempotency_key=idem_key)
    except IntegrityError:
        existing = Order.objects.prefetch_related("items__product").get(idempotency_key=idem_key)
        return Response(OrderSerializer(existing).data, status=200)

    total = 0
    for row in items:
        try:
            product = Product.objects.select_for_update().get(
                id=row["product_id"], is_active=True
            )
            qty = int(row["qty"])
        except (KeyError, ValueError, TypeError, Product.DoesNotExist):
            transaction.set_rollback(True)
            return Response({"detail": "آیتم ارسالی نامعتبر است."}, status=400)

        if qty <= 0 or product.stock < qty:
            transaction.set_rollback(True)
            return Response(
                {"detail": f"موجودی «{product.name}» کافی نیست (موجود: {product.stock})."},
                status=409,
            )

        product.stock -= qty
        product.save(update_fields=["stock", "updated_at"])
        OrderItem.objects.create(
            order=order, product=product, qty=qty, unit_price=product.price
        )
        StockMovement.objects.create(
            product=product,
            kind=StockMovement.Kind.OUT,
            delta=-qty,
            note=f"ثبت سفارش #{order.id}",
            order=order,
        )
        total += product.price * qty

    order.total_amount = total
    order.save(update_fields=["total_amount"])
    return Response(OrderSerializer(order).data, status=201)


@api_view(["GET"])
def movement_collection(request):
    qs = StockMovement.objects.select_related("product", "order").order_by("-created_at")[:80]
    sku = request.query_params.get("sku", "").strip()
    if sku:
        qs = qs.filter(product__sku__icontains=sku)
    return Response(StockMovementSerializer(qs, many=True).data)


@api_view(["GET"])
def orders_export_csv(request):
    orders = Order.objects.prefetch_related("items__product").order_by("-created_at")
    response = HttpResponse(content_type="text/csv; charset=utf-8")
    response["Content-Disposition"] = 'attachment; filename="stockpulse-orders.csv"'
    response.write("\ufeff")

    writer = csv.writer(response)
    writer.writerow(["order_id", "created_at", "total_amount", "items_summary"])
    for order in orders:
        summary = " | ".join(
            f"{item.product.name} ({item.product.sku}) x{item.qty}" for item in order.items.all()
        )
        writer.writerow([order.id, order.created_at.isoformat(), order.total_amount, summary])
    return response