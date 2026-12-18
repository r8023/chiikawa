
(async () => {
  // ==============================
  // 1. 基本設定
  // ==============================
  if (window.__autoCartRunning) {
    console.warn("自動加入購物車程式已在執行中");
    return;
  }

  window.__autoCartRunning = true;

  const CONFIG = {
    endpoint:
      "https://chiikawa-pocket-goods-store.myshopify.com/api/2026-10/graphql.json",
    token: "17dcf71ecda80f11e15d3f99380770d2",
    cartKey: "app:cartId",
    quantity: 1,
    delay: 500,
    toastDuration: 3500
  };

  const sleep = ms =>
    new Promise(resolve => setTimeout(resolve, ms));

  const headers = {
    "Content-Type": "application/json",
    "X-Shopify-Storefront-Access-Token": CONFIG.token
  };

  // ==============================
  // 2. Toast UI
  // ==============================
  document.getElementById("auto-cart-ui")?.remove();

  const style = document.createElement("style");
  style.id = "auto-cart-style";
  style.textContent = `
    #auto-cart-ui {
      position: fixed;
      z-index: 2147483647;
      right: 20px;
      bottom: 20px;
      width: 360px;
      max-width: calc(100vw - 32px);
      font-family: Arial, sans-serif;
      pointer-events: none;
    }

    #auto-cart-status {
      background: #202124;
      color: white;
      padding: 16px;
      border-radius: 12px;
      margin-bottom: 12px;
      box-shadow: 0 5px 20px #0004;
    }

    #auto-cart-progress {
      height: 7px;
      background: #555;
      border-radius: 10px;
      overflow: hidden;
      margin-top: 12px;
    }

    #auto-cart-progress-bar {
      height: 100%;
      width: 0%;
      background: #22c55e;
      transition: width .2s;
    }

    #auto-cart-toasts {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .auto-cart-toast {
      display: flex;
      gap: 12px;
      align-items: flex-start;
      background: #202124;
      color: white;
      padding: 13px 15px;
      border-radius: 10px;
      border-left: 4px solid #999;
      box-shadow: 0 5px 20px #0004;
      animation: auto-cart-in .2s ease;
      overflow-wrap: anywhere;
    }

    .auto-cart-toast.success {
      border-left-color: #22c55e;
    }

    .auto-cart-toast.error {
      border-left-color: #ef4444;
    }

    .auto-cart-toast.warning {
      border-left-color: #f59e0b;
    }

    .auto-cart-toast-icon {
      font-size: 20px;
    }

    .auto-cart-toast-title {
      font-size: 13px;
      font-weight: bold;
      margin-bottom: 5px;
    }

    .auto-cart-toast-name {
      font-size: 13px;
      line-height: 1.5;
    }

    .auto-cart-toast-reason {
      color: #bbb;
      font-size: 12px;
      margin-top: 4px;
    }

    #auto-cart-close {
        position: absolute;
        top: 12px;
        right: 12px;
        width: 26px;
        height: 26px;
        border: none;
        border-radius: 50%;
        background: transparent;
        color: #fff;
        font-size: 21px;
        line-height: 1;
        cursor: pointer;
        pointer-events: auto;
    }

    #auto-cart-close:hover {
        background: rgba(255,255,255,.15);
    }

    @keyframes auto-cart-in {
      from { opacity: 0; transform: translateX(25px); }
      to { opacity: 1; transform: translateX(0); }
    }
  `;

  document.head.appendChild(style);

  const ui = document.createElement("div");
  ui.id = "auto-cart-ui";
  ui.innerHTML = `
    <div id="auto-cart-status" style="position:relative">
      <button id="auto-cart-close" title="關閉通知">×</button>
      <div style="font-size:15px;font-weight:bold">
        🛒 自動加入購物車
      </div>
      <div id="auto-cart-progress-text"
        style="font-size:13px;margin-top:8px">
        正在初始化...
      </div>
      <div id="auto-cart-progress">
        <div id="auto-cart-progress-bar"></div>
      </div>
    </div>
    <div id="auto-cart-toasts"></div>
  `;

  document.body.appendChild(ui);

  document.getElementById("auto-cart-close")
  .addEventListener("click", () => {
    ui.remove();
  });

  const toastContainer =
    document.getElementById("auto-cart-toasts");

  function showToast(type, name, reason = "") {
    const settings = {
      success: ["✓", "加入購物車成功"],
      error: ["✕", "加入購物車失敗"],
      warning: ["⚠", "商品已略過"]
    };

    const [icon, title] = settings[type];

    const toast = document.createElement("div");
    toast.className = `auto-cart-toast ${type}`;

    const iconEl = document.createElement("div");
    iconEl.className = "auto-cart-toast-icon";
    iconEl.textContent = icon;

    const content = document.createElement("div");

    const titleEl = document.createElement("div");
    titleEl.className = "auto-cart-toast-title";
    titleEl.textContent = title;

    const nameEl = document.createElement("div");
    nameEl.className = "auto-cart-toast-name";
    nameEl.textContent = name;

    content.append(titleEl, nameEl);

    if (reason) {
      const reasonEl = document.createElement("div");
      reasonEl.className = "auto-cart-toast-reason";
      reasonEl.textContent = reason;
      content.appendChild(reasonEl);
    }

    toast.append(iconEl, content);
    toastContainer.appendChild(toast);

    setTimeout(() => toast.remove(), CONFIG.toastDuration);
  }

  function updateProgress(current, total, message) {
    const percent = total
      ? Math.round(current / total * 100)
      : 0;

    document.getElementById(
      "auto-cart-progress-text"
    ).textContent = `${current}/${total}｜${message}`;

    document.getElementById(
      "auto-cart-progress-bar"
    ).style.width = `${percent}%`;
  }

  // ==============================
  // 3. GraphQL API
  // ==============================
  async function graphql(query, variables = {}) {
    const response = await fetch(CONFIG.endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({ query, variables })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    if (result.errors?.length) {
      throw new Error(
        result.errors.map(e => e.message).join("; ")
      );
    }

    return result.data;
  }

  // ==============================
  // 4. 購物車 GraphQL
  // ==============================
  const CART_QUERY = `
    query Cart($cartId: ID!) {
      cart(id: $cartId) {
        id
        totalQuantity
        lines(first: 250) {
          nodes {
            merchandise {
              ... on ProductVariant {
                id
              }
            }
          }
        }
      }
    }
  `;

  const CART_CREATE = `
    mutation CartCreate($input: CartInput!) {
      cartCreate(input: $input) {
        cart {
          id
          totalQuantity
        }
        userErrors {
          field
          message
        }
      }
    }
  `;

  const CART_LINES_ADD = `
    mutation CartLinesAdd(
      $cartId: ID!,
      $lines: [CartLineInput!]!
    ) {
      cartLinesAdd(cartId: $cartId, lines: $lines) {
        cart {
          id
          totalQuantity
        }
        userErrors {
          field
          message
        }
      }
    }
  `;

  function checkUserErrors(result) {
    if (result?.userErrors?.length) {
      throw new Error(
        result.userErrors
          .map(e => e.message)
          .join("; ")
      );
    }

    if (!result?.cart?.id) {
      throw new Error("API 未回傳有效購物車");
    }
  }

  // ==============================
  // 5. 讀取現有購物車
  // ==============================
  let cartId = localStorage.getItem(CONFIG.cartKey);
  const existingVariantIds = new Set();

  if (cartId) {
    try {
      const data = await graphql(CART_QUERY, { cartId });

      if (data.cart) {
        cartId = data.cart.id;

        data.cart.lines.nodes.forEach(node => {
          const id = node.merchandise?.id;
          if (id) existingVariantIds.add(id);
        });

        console.log(
          "沿用現有購物車，商品數量：",
          data.cart.totalQuantity
        );
      } else {
        localStorage.removeItem(CONFIG.cartKey);
        cartId = null;
      }
    } catch (error) {
      console.error("讀取購物車失敗：", error);
      showToast("error", "購物車初始化", error.message);
      document.getElementById(
        "auto-cart-progress-text"
      ).textContent = "購物車讀取失敗，已停止執行";
      window.__autoCartRunning = false;
      return;
    }
  }

  // ==============================
  // 6. 掃描商品卡片並去重
  // ==============================
  const cards = [
    ...document.querySelectorAll(
      'a.animate-product-card[href^="/products/"]'
    )
  ];

  const productMap = new Map();

  cards.forEach(card => {
    const url = new URL(card.href, location.origin);
    const match = url.pathname.match(
      /^\/products\/([^/]+)/
    );

    if (!match) return;

    const handle = match[1];

    if (!productMap.has(handle)) {
      productMap.set(handle, {
        handle,
        name: card.querySelector("img")?.alt || handle
      });
    }
  });

  const products = [...productMap.values()];

  console.log("商品卡片數量：", cards.length);
  console.log("去重後商品數量：", products.length);

  if (!products.length) {
    showToast("error", "商品掃描", "沒有找到商品卡片");
    window.__autoCartRunning = false;
    return;
  }

  // ==============================
  // 7. 商品查詢
  // ==============================
  const PRODUCT_QUERY = `
    query ProductByHandle($handle: String!) {
      product(handle: $handle) {
        id
        title
        availableForSale
        variants(first: 100) {
          nodes {
            id
            availableForSale
          }
        }
      }
    }
  `;

  // ==============================
  // 8. 逐項加入購物車
  // ==============================
  let added = 0;
  let skipped = 0;
  let failed = 0;

  try {
    for (let i = 0; i < products.length; i++) {
      const item = products[i];
      const index = i + 1;

      updateProgress(
        i,
        products.length,
        `正在查詢：${item.name}`
      );

      try {
        const data = await graphql(
          PRODUCT_QUERY,
          { handle: item.handle }
        );

        const product = data.product;
        const name = product?.title || item.name;

        if (!product || !product.availableForSale) {
          skipped++;
          showToast(
            "warning",
            name,
            "商品目前無法購買"
          );
          continue;
        }

        const variant = product.variants.nodes.find(
          v => v.availableForSale
        );

        if (!variant) {
          skipped++;
          showToast(
            "warning",
            name,
            "沒有可購買的商品規格"
          );
          continue;
        }

        if (existingVariantIds.has(variant.id)) {
          skipped++;
          showToast(
            "warning",
            name,
            "購物車已經有此規格"
          );
          continue;
        }

        const lines = [{
          merchandiseId: variant.id,
          quantity: CONFIG.quantity
        }];

        let result;

        if (cartId) {
          const response = await graphql(
            CART_LINES_ADD,
            { cartId, lines }
          );

          result = response.cartLinesAdd;
        } else {
          const response = await graphql(
            CART_CREATE,
            { input: { lines } }
          );

          result = response.cartCreate;
        }

        checkUserErrors(result);

        cartId = result.cart.id;

        localStorage.setItem(
          CONFIG.cartKey,
          cartId
        );

        existingVariantIds.add(variant.id);
        added++;

        showToast("success", name);

        console.log(
          `[${index}/${products.length}] 加入成功：${name}`
        );

      } catch (error) {
        failed++;

        showToast(
          "error",
          item.name,
          error.message
        );

        console.error(
          `[${index}/${products.length}] 加入失敗：`,
          item.name,
          error
        );
      }

      updateProgress(
        index,
        products.length,
        `完成：${item.name}`
      );

      await sleep(CONFIG.delay);
    }

    // ==============================
    // 9. 完成統計
    // ==============================
    updateProgress(
      products.length,
      products.length,
      "全部執行完成"
    );

    console.log("========== 執行完成 ==========");
    console.log("成功加入：", added);
    console.log("略過商品：", skipped);
    console.log("失敗商品：", failed);
    console.log("Cart ID：", cartId);

    showToast(
      "success",
      "全部商品處理完成",
      `成功 ${added}｜略過 ${skipped}｜失敗 ${failed}`
    );

  } finally {
    window.__autoCartRunning = false;
  }
})();
