import { useEffect, useState } from "react";
import "./App.css";
import { BsCupHot } from "react-icons/bs";
import { FaCoffee, FaGlassWhiskey } from "react-icons/fa";
import { IoWaterOutline } from "react-icons/io5";
import { CiSearch } from "react-icons/ci";
import axios from "axios";
import { MdLocalBar } from "react-icons/md";
import { TbGlass, TbGlassFull } from "react-icons/tb";
import AdminDashboard from "./AdminDashboard";

function PublicMenu() {
  const [drinks, setDrinks] = useState([])
  const [menuError, setMenuError] = useState(false)
  const [menuLoading, setMenuLoading] = useState(true)

  useEffect(() => {
    let isMounted = true
    const loadMenu = () => axios.get("/products/menu")
      .then(res => {
        if (isMounted) {
          setDrinks(Array.isArray(res.data.data) ? res.data.data : [])
          setMenuError(false)
        }
      })
      .catch(error => {
        console.error("Unable to load menu", error)
        if (isMounted) setMenuError(true)
      })
      .finally(() => {
        if (isMounted) setMenuLoading(false)
      })
    loadMenu()
    const refreshTimer = window.setInterval(loadMenu, 10000)
    window.addEventListener("focus", loadMenu)
    return () => {
      isMounted = false
      window.clearInterval(refreshTimer)
      window.removeEventListener("focus", loadMenu)
    }
  }, [])

  const [selectedCategory, setSelectedCategory] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");


  const renderDrinkList = drinks =>
    drinks.map((drink) => (
      <li
        key={drink.id || `${drink.name}-${drink.price}`}
        className="flex justify-between border-b border-[#e1e3e7] py-2"
      >
        <span className="flex gap-2 text-lg md:text-xl font-bold font-serif items-center"><BsCupHot />{drink.name}</span>
        <span className="text-lg md:text-xl font-bold whitespace-nowrap">₦{Number(drink.price).toLocaleString("en-NG")}</span>
      </li>
    ));

  const categorizeItem = (item) => {
    const knownCategories = [
      "alcoholic-beverages",
      "beers",
      "soft-drinks",
      "bitters-spirits",
      "hot-beverages",
      "other",
    ];
    if (knownCategories.includes(item.category)) return item.category;

    const name = item.name.toLowerCase();
    // const description = item.description.toLowerCase();

    // Alcoholic beverages
    if (
      name.includes("whisky") ||
      name.includes("whiskey") ||
      name.includes("vodka") ||
      name.includes("gin") ||
      name.includes("rum") ||
      name.includes("tequila") ||
      name.includes("brandy") ||
      name.includes("cognac") ||
      name.includes("martel") ||
      name.includes("glenfiddich") ||
      name.includes("bacardi") ||
      name.includes("gordons") ||
      name.includes("campari") ||
      name.includes("carlo rossi") ||
      name.includes("coloman") ||
      name.includes("casamegos") ||
      name.includes("barleys") ||
      name.includes("smirnoff") ||
      name.includes("john bannermans") ||
      name.includes("climax") ||
      name.includes("double black")
    ) {
      return "alcoholic-beverages";
    }

    // Beers
    if (
      name.includes("heineken") ||
      name.includes("guinness") ||
      name.includes("trophy") ||
      name.includes("goldberg") ||
      name.includes("castle lite") ||
      name.includes("budweiser") ||
      name.includes("tiger") ||
      name.includes("desperado") ||
      name.includes("stout")
    ) {
      return "beers";
    }

    // Soft drinks and non-alcoholic
    if (
      name.includes("coke") ||
      name.includes("cola") ||
      name.includes("water") ||
      name.includes("chivita") ||
      name.includes("fayrous") ||
      name.includes("monster") ||
      name.includes("yoghurt") ||
      name.includes("tunik")
    ) {
      return "soft-drinks";
    }

    // Bitters and spirits
    if (
      name.includes("bitters") ||
      name.includes("ace") ||
      name.includes("plastic origin") ||
      name.includes("black bullet") ||
      name.includes("four cousin") ||
      name.includes("andre rose")
    ) {
      return "bitters-spirits";
    }

    // Coffee and hot beverages
    if (
      name.includes("cappuccino") ||
      name.includes("coffee") ||
      name.includes("tea")
    ) {
      return "hot-beverages";
    }

    // Default category
    return "other";
  };


  const categories = [
    { id: "all", name: "All", icon: <MdLocalBar className="text-xl" /> },
    {
      id: "alcoholic-beverages",
      name: "ALCOHOLIC BEVERAGES",
      icon: <FaGlassWhiskey className="text-xl" />,
    },
    {
      id: "beers",
      name: "BEERS",
      icon: <TbGlass className="text-xl" />,
    },
    {
      id: "soft-drinks",
      name: "SOFT DRINKS",
      icon: <IoWaterOutline className="text-xl" />,
    },
    {
      id: "bitters-spirits",
      name: "BITTERS & SPIRITS",
      icon: <FaGlassWhiskey className="text-xl" />,
    },
    {
      id: "hot-beverages",
      name: "HOT BEVERAGES",
      icon: <FaCoffee className="text-xl" />,
    },
    {
      id: "other",
      name: "OTHER",
      icon: <TbGlassFull className="text-xl" />,
    },
  ];



  const itemsWithCategories = drinks.map((item) => ({
    ...item,
    category: categorizeItem(item),
  }));

  const filteredItems = itemsWithCategories.filter((item) => {
    const matchesSearch = item.name
      .toLowerCase()
      .includes(searchQuery.toLowerCase());
    const matchesCategory =
      selectedCategory === "all" || item.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  const groupedItems = filteredItems.reduce((acc, item) => {
    if (!acc[item.category]) {
      acc[item.category] = [];
    }
    acc[item.category].push(item);
    return acc;
  }, {});


  return (
    <div className="lounge-page text-black min-h-screen p-0 m-0 sm:p-0">
      <div className=" mx-auto px-8 lg:px-8">
        <header className="text-center mb-6">
          <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-center mb-2 font-serif tracking-wide">Real Obafunso Lounge</h1>
          <div className="text-center max-w-2xl pt-2 mx-auto">
            <p className="text-gray-600 text-sm md:text-base lg:text-lg font-serif italic mb-2">
              Where Tradition Meets Modern Elegance
            </p>
            <p className="text-gray-600 text-xs md:text-sm lg:text-base font-serif">
              From perfectly crafted coffee to refreshing beverages and premium spirits, discover our curated selection of drinks.
              Each item is thoughtfully selected to provide the perfect refreshment for any occasion.
            </p>
          </div>
        </header>

        <hr className="border-[#e1e3e7]" />

        <div className="sticky top-0 backdrop-blur-sm border-b border-gray-200 z-10 w-full">
          <div className="flex justify-center mt-4 pt-4">
            <div className="relative w-full max-w-md">
              <CiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                aria-label="Search menu"
                placeholder="Search menu..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-4 py-3 border-2 border-[#e1e3e7] rounded-[5px] text-black focus:outline-none focus:ring-2 focus:ring-gray-300 transition duration-300"
              />
            </div>
          </div>
          
          <div className="flex justify-center my-2">
            <div className="w-full max-w-2xl flex overflow-x-auto space-x-4 px-2 sm:px-0">
              {categories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  aria-pressed={selectedCategory === category.id}
                  onClick={() => {

                    setSelectedCategory(category.id);

                  }}
                  className={`flex items-center justify-center min-w-[220px] sm:min-w-[250px] px-3 py-1.5 mb-3 mt-2 rounded-full border-2 transition-colors duration-300 ${selectedCategory === category.id
                    ? "bg-gray-800 text-gray-300"
                    : "bg-white text-black font-bold"
                    }`}
                >
                  <span className="mr-2 text-base sm:text-lg">{category.icon}</span>
                  <span className="text-sm sm:text-base">{category.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>


        <hr className="border-[#e1e3e7] mb-4" />



        <div>
          {menuLoading && <p className="text-center py-8 text-gray-600" role="status">Loading menu...</p>}
          {menuError && <p className="text-center py-8 text-red-700" role="alert">The menu is temporarily unavailable. Please try again shortly.</p>}
          {
            categories.map((category) => {
              const items = groupedItems[category.id];

              if (!items || items.length === 0) return null; // Skip empty categories

              return (
                <div key={category.name} className="mb-6">
                  <h2 className="text-2xl md:text-3xl lg:text-4xl md:mb-8 font-serif font-bold flex items-center gap-3">
                    {category.icon}
                    {category.name}
                  </h2>
                  <ul>{renderDrinkList(items)}</ul>
                </div>
              );
            })

          }
        </div>
        {!menuLoading && !menuError && filteredItems.length === 0 && (
          <div className="text-center py-12 md:py-16">
            <p className="text-gray-600 text-base md:text-lg font-serif">
              No menu items found. Please try a different search.
            </p>
          </div>
        )}

        <footer className="public-menu-footer"><span>Real Obafunso Lounge · Menu</span><a href="/admin">Staff admin</a></footer>

      </div>
    </div>
  );
}

function App() {
  return window.location.pathname.startsWith("/admin") ? <AdminDashboard /> : <PublicMenu />;
}

export default App;
