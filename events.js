<script>
(function () {

  /* ---------- util ---------- */
  function num(n){ var x=parseFloat(n); return isNaN(x)?0:+x; }

  /* ---------- build GA4-items ---------- */
  function items(gkProds){
    var arr=[], p, i;
    if(!gkProds||!gkProds.length) return arr;
    for(i=0;i<gkProds.length;i++){
      p=gkProds[i]||{};
      arr.push({
        item_id     : "shopify_IN_" + p["Product ID"] + "_" + p["Product Variant Id"],
        item_name   : p["Product Name"],
        product_id  : String(p["Product ID"]),
        variant_id  : String(p["Product Variant Id"]),
        quantity    : num(p["Product Quantity"]),
        price       : num(p["Product Price"]),
        currency    : p["Currency"]||"INR",
        item_brand  : "Bonkers Corner",
        item_variant: p.Size||"",
        item_category: p.Category||""
      });
    }
    return arr;
  }

  /* ---------- push GA4 event ---------- */
  function pushGA4(eName, gk, raw){
    var d = gk && gk.data || {};
    var c = d.commonAnalyticsData || {};

    var merch = num(c.cart_total_price);                         /* merchandise */
    var ship  = num(d.shippingCharge) + num(c.codCharges||0);    /* ship + COD  */
    var disc  = num(d.discountAmount || c.discount || 0);
    var tax   = num(d.tax || c.tax || 0);

    /* build ecommerce */
    var ec = {
      value   : merch,           /* GA4 will add ship & tax and subtract discount */
      currency: c.currency||"INR",
      shipping: ship||undefined,
      tax     : tax  ||undefined,
      discount: disc ||undefined,
      coupon  : c.coupon||"",
      items   : items(c.products)
    };

    if(d.paymentMethod)  ec.payment_type  = d.paymentMethod;
    if(d.shippingMethod) ec.shipping_tier = d.shippingMethod;
    if(eName==="purchase"){
      ec.transaction_id = d.orderId || d.orderName || d.moid;
      ec.affiliation    = "GoKwik";
    }

    /* user hashes */
    var u = d.userAddress || {};

    window.dataLayer.push({
      event          : eName,
      ecommerce      : ec,
      gokwikUser     : {
        email_hash : u.hashed_email || u.email_hash,
        phone_hash : u.hashed_phone || u.phone_hash,
        city       : u.city,
        state      : u.state,
        country    : u.country,
        pincode    : u.pincode
      },
      gokwikMeta     : {
        raw_event         : raw,
        shopify_session_id: d.shopifySessionId,
        request_id        : c.request_id,
        timestamp         : d.timestamp,
        step              : (eName==="begin_checkout")?1:(eName==="add_shipping_info")?2:(eName==="add_payment_info")?3:(eName==="purchase")?4:0
      },
      gokwikPayload  : gk        /* full untouched blob */
    });
  }

  /* ---------- postMessage listener ---------- */
  window.addEventListener("message",function(evt){
    try{
      var gk = evt.data||{};
      if(gk.analyticsName!=="shopifyAnalytics") return;

      /* raw event push (for QA) */
      window.dataLayer = window.dataLayer||[];
      window.dataLayer.push({event:"gokwik_"+gk.eventName,gokwikData:gk});

      /* store orderPlaced before redirect */
      if(gk.eventName==="orderPlaced" && gk.data){
        sessionStorage.setItem("gokwik_orderPlaced",JSON.stringify(gk));
      }

      /* funnel mapping */
      if(gk.eventName==="checkoutStarted") pushGA4("begin_checkout"   ,gk,"checkoutStarted");
      if(gk.eventName==="addressStep")     pushGA4("add_shipping_info",gk,"addressStep");
      if(gk.eventName==="paymentStep")     pushGA4("add_payment_info" ,gk,"paymentStep");

    }catch(e){console.warn("GK listener err",e);}
  },false);

  /* ---------- thank-you page purchase restore ---------- */
  try{
    var cached = sessionStorage.getItem("gokwik_orderPlaced");
    if(cached){
      pushGA4("purchase",JSON.parse(cached),"orderPlaced");
      sessionStorage.removeItem("gokwik_orderPlaced");
    }
  }catch(e2){console.warn("GK restore err",e2);}

})();
</script>
