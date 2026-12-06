(() => {
  const cfg=window.APP_CONFIG||{};
  const configured=cfg.SUPABASE_URL&&!cfg.SUPABASE_URL.includes("YOUR-")&&cfg.SUPABASE_ANON_KEY&&!cfg.SUPABASE_ANON_KEY.includes("YOUR_");
  const $=id=>document.getElementById(id);
  if(!configured){$("login-message").textContent="Setup required: configure config.js with your Supabase URL and public anon/publishable key.";return;}
  const db=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY);
  let restaurant=null,items=[];
  const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const say=(id,msg)=>$(id).textContent=msg;
  async function init(){
    const {data:{session}}=await db.auth.getSession();
    if(session) await showDashboard();
  }
  $("login-form").addEventListener("submit",async e=>{
    e.preventDefault();say("login-message","Signing in…");
    const {error}=await db.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});
    if(error){say("login-message",error.message);return;} await showDashboard();
  });
  $("logout").addEventListener("click",async()=>{await db.auth.signOut();location.reload();});
  async function showDashboard(){
    const {data:{user}}=await db.auth.getUser();
    const {data:membership,error}=await db.from("restaurant_members").select("restaurant_id,role,restaurants(*)").eq("user_id",user.id).maybeSingle();
    if(error||!membership||!membership.restaurants){say("login-message","No restaurant is assigned to this account. Ask the platform administrator to assign your restaurant.");await db.auth.signOut();return;}
    restaurant=membership.restaurants;
    $("login-card").hidden=true;$("dashboard").hidden=false;
    $("dashboard-title").textContent=restaurant.name+" — Menu";
    fillProfile();await loadItems();
  }
  function fillProfile(){
    $("profile-name").value=restaurant.name||"";$("profile-tagline").value=restaurant.tagline||"";
    $("profile-description").value=restaurant.description||"";$("profile-address").value=restaurant.address||"";
    $("profile-whatsapp").value=restaurant.whatsapp||"";$("profile-logo").value=restaurant.logo_url||"";
  }
  async function loadItems(){
    const {data,error}=await db.from("menu_items").select("*").eq("restaurant_id",restaurant.id).order("created_at",{ascending:false});
    if(error){$("items-list").innerHTML='<p class="notice">Could not load items: '+esc(error.message)+'</p>';return;}
    items=data||[];renderItems();
  }
  function renderItems(){
    $("items-list").innerHTML=items.length?items.map(x=>`<div class="admin-item">
      ${x.image_url?`<img src="${esc(x.image_url)}" alt="">`:`<div style="width:64px;height:58px;background:#24211b;border-radius:6px"></div>`}
      <div class="admin-item-info"><strong>${esc(x.name)} — ₹${Number(x.price).toFixed(2).replace(/\.00$/,"")}</strong><small>${esc(x.category)} · ${x.food_type==="veg"?"Veg":"Non-Veg"} · ${x.is_available?"Available":"Sold out"}</small></div>
      <div class="item-actions"><button class="small-button" data-edit="${x.id}">Edit</button><button class="small-button danger" data-delete="${x.id}">Delete</button></div></div>`).join(""):'<div class="empty">No food items yet. Select “Add item” to create your first dish.</div>';
    $("items-list").querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>editItem(b.dataset.edit));
    $("items-list").querySelectorAll("[data-delete]").forEach(b=>b.onclick=()=>deleteItem(b.dataset.delete));
  }
  function editItem(id){
    const x=items.find(i=>i.id===id);$("item-form").reset();
    $("item-id").value=x?.id||"";$("item-name").value=x?.name||"";$("item-description").value=x?.description||"";
    $("item-price").value=x?.price??"";$("item-category").value=x?.category||"Main Course";
    $("item-type").value=x?.food_type||"veg";$("item-image").value=x?.image_url||"";
    $("item-available").checked=x?.is_available??true;$("dialog-title").textContent=x?"Edit food item":"Add food item";
    $("item-dialog").showModal();
  }
  $("new-item").onclick=()=>editItem(null);$("close-dialog").onclick=()=>$("item-dialog").close();
  $("item-form").addEventListener("submit",async e=>{
    e.preventDefault();say("item-message","Saving…");
    const id=$("item-id").value;
    const record={restaurant_id:restaurant.id,name:$("item-name").value.trim(),description:$("item-description").value.trim(),price:Number($("item-price").value),category:$("item-category").value.trim(),food_type:$("item-type").value,image_url:$("item-image").value.trim()||null,is_available:$("item-available").checked};
    const result=id?await db.from("menu_items").update(record).eq("id",id).eq("restaurant_id",restaurant.id):await db.from("menu_items").insert(record);
    if(result.error){say("item-message",result.error.message);return;}
    $("item-dialog").close();await loadItems();
  });
  async function deleteItem(id){
    if(!confirm("Delete this food item?"))return;
    const {error}=await db.from("menu_items").delete().eq("id",id).eq("restaurant_id",restaurant.id);
    if(error){alert(error.message);return;}await loadItems();
  }
  $("profile-form").addEventListener("submit",async e=>{
    e.preventDefault();say("profile-message","Saving…");
    const changes={name:$("profile-name").value.trim(),tagline:$("profile-tagline").value.trim(),description:$("profile-description").value.trim(),address:$("profile-address").value.trim(),whatsapp:$("profile-whatsapp").value.trim(),logo_url:$("profile-logo").value.trim()||null};
    const {data,error}=await db.from("restaurants").update(changes).eq("id",restaurant.id).select().single();
    if(error){say("profile-message",error.message);return;}restaurant=data;$("dashboard-title").textContent=restaurant.name+" — Menu";say("profile-message","Profile saved.");
  });
  document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{
    document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===b));
    $("items-tab").hidden=b.dataset.tab!=="items";$("profile-tab").hidden=b.dataset.tab!=="profile";
  });
  init();
})();