(() => {
  const cfg = window.APP_CONFIG || {};
  const ready = cfg.SUPABASE_URL && !cfg.SUPABASE_URL.includes("YOUR-") && cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_ANON_KEY.includes("YOUR_");
  const notice = document.getElementById("notice");
  if (!ready) { notice.textContent = "Setup required: add your Supabase project URL and public anon/publishable key in config.js."; return; }
  const db = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
  const slug = new URLSearchParams(location.search).get("slug");
  if (!slug) { notice.textContent = "This menu link is incomplete. Please scan the restaurant's QR code again."; return; }
  let selectedCategory = "All", selectedType = "all", allItems = [];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  async function load() {
    const {data: restaurant, error} = await db.from("restaurants").select("*").eq("slug", slug).eq("is_active", true).maybeSingle();
    if (error || !restaurant) { notice.textContent = "Restaurant menu not found or currently unavailable."; return; }
    document.title = restaurant.name + " | Digital Menu";
    document.getElementById("restaurant-name").textContent = restaurant.name;
    document.getElementById("hero-name").textContent = restaurant.name;
    document.getElementById("contact-name").textContent = restaurant.name;
    document.getElementById("restaurant-tagline").textContent = restaurant.tagline || "";
    document.getElementById("restaurant-description").textContent = restaurant.description || "Freshly prepared favourites, made for you.";
    document.getElementById("restaurant-address").textContent = restaurant.address || "";
    if (restaurant.logo_url) document.querySelector(".brand-mark").innerHTML = `<img src="${esc(restaurant.logo_url)}" alt="" style="width:30px;height:30px;object-fit:contain">`;
    const wa = (restaurant.whatsapp || "").replace(/\D/g, "");
    if (wa) { const a=document.getElementById("whatsapp-link"); a.href="https://wa.me/"+wa+"?text="+encodeURIComponent("Hello, I viewed your digital menu."); a.hidden=false; }
    const {data: categories} = await db.from("categories").select("name,sort_order").eq("restaurant_id", restaurant.id).order("sort_order");
    const {data: items, error: itemError} = await db.from("menu_items").select("*").eq("restaurant_id", restaurant.id).eq("is_available", true).order("created_at", {ascending:false});
    if (itemError) { notice.textContent = "Could not load this menu. Please try again."; return; }
    allItems = items || [];
    const names = ["All", ...new Set([...(categories||[]).map(x=>x.name), ...allItems.map(x=>x.category)].filter(Boolean))];
    const holder=document.getElementById("category-list");
    holder.innerHTML=names.map(n=>`<button class="category ${n==="All"?"active":""}" data-category="${esc(n)}">${esc(n)}</button>`).join("");
    holder.querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{selectedCategory=b.dataset.category;holder.querySelectorAll("button").forEach(x=>x.classList.toggle("active",x===b));render();}));
    document.querySelectorAll(".filter").forEach(b=>b.addEventListener("click",()=>{selectedType=b.dataset.filter;document.querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x===b));render();}));
    notice.textContent = allItems.length ? "" : "The restaurant hasn't added menu items yet.";
    render();
  }
  function render(){
    const list=allItems.filter(x=>(selectedCategory==="All"||x.category===selectedCategory)&&(selectedType==="all"||x.food_type===selectedType));
    document.getElementById("menu-grid").innerHTML=list.map(x=>`<article class="food-card">
      ${x.image_url?`<img loading="lazy" src="${esc(x.image_url)}" alt="${esc(x.name)}">`:`<div style="height:175px;display:grid;place-items:center;color:#806b42">FOOD PHOTO</div>`}
      <div class="food-info"><div class="food-top"><h3>${esc(x.name)}</h3><span class="price">₹${Number(x.price).toFixed(2).replace(/\.00$/,"")}</span></div>
      <p class="food-desc">${esc(x.description||"")}</p><div class="food-meta"><span class="food-type ${x.food_type==="veg"?"veg":"nonveg"}">${x.food_type==="veg"?"● VEG":"● NON-VEG"}</span><span>${esc(x.category||"")}</span></div></div></article>`).join("");
    if(!list.length && allItems.length) document.getElementById("menu-grid").innerHTML='<p class="empty">No items in this selection.</p>';
  }
  load();
})();