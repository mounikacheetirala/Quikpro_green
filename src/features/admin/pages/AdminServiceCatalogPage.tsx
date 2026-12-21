import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Search, X } from "lucide-react";
import { useOutsideClick } from "../../../hooks";
import { serviceRequest, type ServiceCategory, type ServiceItem } from "../../../services/serviceMarketplaceApi";
import {
  adminServiceApi, loadAdminServiceCatalog, pricingType, serviceMoney,
} from "../../../services/adminServiceCatalogApi";
import "../../../styles/core-admin.css";
import "../../../styles/service-admin-theme.css";

export function AdminServiceCatalogPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [csrf, setCsrf] = useState("");
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState("");
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "danger"; text: string } | null>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  useOutsideClick(searchBoxRef, () => setSearchOpen(false));

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const response = await loadAdminServiceCatalog();
      setCategories(response.categories);
      setCsrf(response.csrf_token);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load service catalogue.";
      if (/sign in|access denied/i.test(message)) {
        navigate(`/react/login?next=${encodeURIComponent(location.pathname)}`, { replace: true });
      } else {
        setNotice({ type: "danger", text: message });
      }
    } finally {
      setLoading(false);
    }
  }, [location.pathname, navigate]);

  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => {
    const state = location.state as { message?: string } | null;
    if (state?.message) setNotice({ type: "success", text: state.message });
  }, [location.state]);
  async function deleteCategory(category: ServiceCategory) {
    if (!csrf || working) return;
    if (!window.confirm(`Delete category "${category.name}" and its ${category.items.length} services? They will disappear from public pages, while past bookings stay intact.`)) return;
    setWorking(`category-${category.id}`);
    setNotice(null);
    try {
      const result = await serviceRequest<{ success: boolean; message: string }>(
        `${adminServiceApi}/categories/delete`, csrf,
        { id: category.id, confirmation: "DELETE CATEGORY" }
      );
      setNotice({ type: "success", text: result.message });
      await reload();
    } catch (error) {
      setNotice({ type: "danger", text: error instanceof Error ? error.message : "Delete failed." });
    } finally { setWorking(""); }
  }

  async function deleteItem(category: ServiceCategory, item: ServiceItem) {
    if (!csrf || working) return;
    if (!window.confirm(`Delete service "${item.name}" from "${category.name}"? Old bookings will be retained.`)) return;
    setWorking(`item-${item.id}`);
    setNotice(null);
    try {
      const result = await serviceRequest<{ success: boolean; message: string }>(
        `${adminServiceApi}/items/delete`, csrf,
        { id: item.id, category_id: category.id, confirmation: "DELETE SERVICE" }
      );
      setNotice({ type: "success", text: result.message });
      await reload();
    } catch (error) {
      setNotice({ type: "danger", text: error instanceof Error ? error.message : "Delete failed." });
    } finally { setWorking(""); }
  }

  const services = categories.flatMap(category => category.items);
  const activeServices = categories.filter(category => category.is_active).flatMap(category => category.items.filter(item => item.is_active));
  const subcategoryOptions = useMemo(() => {
    const query = search.trim().toLowerCase();
    return categories.flatMap(category => category.items
      .filter(item => !query || `${item.name} ${item.description || ""} ${category.name} ${pricingType(item.pricing_mode)}`.toLowerCase().includes(query))
      .map(item => ({ category, item })));
  }, [categories, search]);
  const filteredCategories = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return categories;
    return categories.flatMap(category => {
      const categoryMatches = `${category.name} ${category.description || ""}`.toLowerCase().includes(query);
      const matchingItems = category.items.filter(item =>
        `${item.name} ${item.description || ""} ${pricingType(item.pricing_mode)}`.toLowerCase().includes(query),
      );
      return categoryMatches || matchingItems.length
        ? [{ ...category, items: categoryMatches ? category.items : matchingItems }]
        : [];
    });
  }, [categories, search]);
  const visibleServiceCount = filteredCategories.reduce((total, category) => total + category.items.length, 0);
  if (loading && !csrf) return <main className="ca-page ca-page-container"><div className="ca-loading">Loading service catalogue…</div></main>;

  return <main className="ca-page ca-page-container sa-admin-page">
    <section className="ca-heading">
      <div>
        <span className="ca-eyebrow">Dynamic home-services catalogue</span>
        <h1>Service Categories &amp; Items</h1>
        <p>Create, edit, publish and delete service categories and sub-services. Charges are set per service, with optional category-level consultation fees for civil works.</p>
      </div>
      <div className="ca-actions">
        <Link className="ca-button secondary" to="/admin">Back to Admin</Link>
        <Link className="ca-button secondary" to="/admin/services/providers">Manage Providers</Link><Link className="ca-button secondary" to="/admin/services/jobs">Service Bookings</Link>
        <Link className="ca-button primary" to="/admin/services/categories/new">Create Category</Link>
      </div>
    </section>
    {notice && <div className={`ca-alert ${notice.type}`} role="status">{notice.text}</div>}
    <section className="ca-stat-grid five">
      <article><strong>{categories.length}</strong><span>Categories</span></article>
      <article><strong>{categories.filter(c => c.is_active).length}</strong><span>Active categories</span></article>
      <article><strong>{services.length}</strong><span>Sub-services</span></article>
      <article><strong>{activeServices.length}</strong><span>Published services</span></article>
      <article><strong>{services.filter(i => i.price_paise == null).length}</strong><span>Without price</span></article>
    </section>
    {Boolean(categories.length) && <section className="ca-catalog-tools" aria-label="Search service catalogue">
      <div>
        <span className="ca-eyebrow">Categories &amp; sub-services</span>
        <h2>Browse the internal catalogue</h2>
        <p>{search.trim() ? `${filteredCategories.length} categories and ${visibleServiceCount} matching sub-services` : "Search categories and their sub-services without adding them to the sidebar."}</p>
      </div>
      <div className="ca-catalog-search-box" ref={searchBoxRef}>
        <div className="ca-catalog-search">
          <Search size={18} aria-hidden="true" />
          <input
            ref={searchInputRef}
            type="search"
            value={search}
            onFocus={() => setSearchOpen(true)}
            onClick={() => setSearchOpen(true)}
            onChange={event => { setSearch(event.target.value); setSearchOpen(true); }}
            onKeyDown={event => { if (event.key === "Escape") setSearchOpen(false); }}
            placeholder="Search category or sub-service"
            aria-label="Search categories and sub-services"
            aria-expanded={searchOpen}
            aria-controls="catalogue-subcategory-options"
            aria-autocomplete="list"
          />
          {search && <button type="button" onClick={() => { setSearch(""); setSearchOpen(true); searchInputRef.current?.focus(); }} aria-label="Clear catalogue search"><X size={17} /></button>}
        </div>
        {searchOpen && <div className="ca-catalog-dropdown" id="catalogue-subcategory-options" role="listbox" aria-label="Subcategories">
          <div className="ca-catalog-dropdown-heading">
            <span>Subcategories</span>
            <small>{subcategoryOptions.length} available</small>
          </div>
          <div className="ca-catalog-dropdown-scroll">
            {subcategoryOptions.length ? subcategoryOptions.map(({ category, item }) =>
              <button
                className="ca-catalog-option"
                type="button"
                role="option"
                aria-selected={search.trim().toLowerCase() === item.name.toLowerCase()}
                key={`${category.id}-${item.id}`}
                onClick={() => { setSearch(item.name); setSearchOpen(false); }}
              >
                <span>{item.name}</span>
                <small>{category.name}</small>
              </button>,
            ) : <div className="ca-catalog-dropdown-empty">No matching subcategories</div>}
          </div>
        </div>}
      </div>
    </section>}
    {filteredCategories.length ? <section className="ca-catalog-list">
      {filteredCategories.map(category => <article className="ca-catalog-card" key={category.id}>
        <div className="ca-catalog-header">
          <div className="ca-catalog-title">
            {category.image_url ? <img className="ca-category-thumb" src={category.image_url} alt={category.name} /> :
              <div className="ca-category-thumb placeholder">{category.name.charAt(0).toUpperCase()}</div>}
            <div>
              <div className="ca-title-line"><h2>{category.name}</h2><span className={`ca-status ${category.is_active ? "success" : "danger"}`}>{category.is_active ? "Active" : "Inactive"}</span></div>
              <p>{category.description || "No category description added."}</p>
              <div className="ca-meta-row"><span>Sort: {category.sort_order}</span><span>{category.items.length} service(s)</span>
                {category.consultation_fee_paise != null && <span>Default civil consultation: {serviceMoney(category.consultation_fee_paise)}</span>}
              </div>
            </div>
          </div>
          <div className="ca-actions">
            <Link className="ca-button success small" to={`/admin/services/categories/${category.id}/items/new`}>Add Item</Link>
            <Link className="ca-button secondary small" to={`/admin/services/categories/${category.id}/edit`}>Edit Category</Link>
            <button className="ca-button danger small" type="button" disabled={Boolean(working)} onClick={() => void deleteCategory(category)}>{working === `category-${category.id}` ? "Deleting…" : "Delete Category"}</button>
          </div>
        </div>
        {category.items.length ? <div className="ca-table-wrap"><table className="ca-table"><thead><tr><th>Sub-service / item</th><th>Pricing type</th><th>Amount paid now</th><th>Duration</th><th>Status</th><th>Actions</th></tr></thead><tbody>
          {category.items.map(item => <tr key={item.id}>
            <td><div className="ca-item-cell">{item.image_url ? <img className="ca-item-thumb" src={item.image_url} alt={item.name}/> : <div className="ca-item-thumb placeholder">{item.name.charAt(0)}</div>}
              <div><strong>{item.name}</strong><small>{item.description || "No description"}</small>
                {!!item.media?.length && <small>{item.media.filter(entry => entry.kind === "image").length} images · {item.media.filter(entry => entry.kind === "video").length} videos</small>}</div></div></td>
            <td><span className="ca-mini-tag">{pricingType(item.pricing_mode)}</span>{item.pricing_mode === "consultation" && item.override_price_paise == null && <small>Category fee</small>}</td>
            <td><strong>{serviceMoney(item.price_paise)}</strong></td><td>{item.duration_minutes} mins</td>
            <td><span className={`ca-status ${item.is_active ? "success" : "danger"}`}>{item.is_active ? "Active" : "Inactive"}</span></td>
            <td><div className="ca-actions">
              <Link className="ca-button secondary small" to={`/admin/services/categories/${category.id}/items/${item.id}/edit`}>Edit</Link>
              <button className="ca-button danger small" type="button" disabled={Boolean(working)} onClick={() => void deleteItem(category, item)}>{working === `item-${item.id}` ? "Deleting…" : "Delete"}</button>
            </div></td>
          </tr>)}
        </tbody></table></div> : <div className="ca-empty compact"><p>No services in this category.</p><Link className="ca-button primary small" to={`/admin/services/categories/${category.id}/items/new`}>Add First Service</Link></div>}
      </article>)}
    </section> : categories.length ? <section className="ca-empty"><h2>No catalogue matches</h2><p>Try a different category or sub-service name.</p><button className="ca-button secondary" type="button" onClick={() => setSearch("")}>Clear Search</button></section> : <section className="ca-empty"><h2>No service categories yet</h2><p>Create a category and add its services to start publishing your catalogue.</p><Link className="ca-button primary" to="/admin/services/categories/new">Create First Category</Link></section>}
  </main>;
}
