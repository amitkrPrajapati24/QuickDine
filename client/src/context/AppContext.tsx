/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useState, useEffect } from "react";


import api from "../lib/api"; 
// import { toast } from "react-toastify";
import toast from"react-hot-toast";



interface UserType {
    _id: string;
    name: string;
    email: string;
    phone?: string;
    role: "user" | "admin" | "owner";
}

interface AppContextType {
    user: UserType | null;
    token: string | null;
    loading: boolean;
    isAuthenticated: boolean;
    isAuthModalOpen: boolean;
    authModalTab: "login" | "register";
    setAuthModalOpen: (open: boolean) => void;
    setAuthModalTab: (tab: "login" | "register") => void;
    openAuthModal: (tab?: "login" | "register") => void;
    login: (email: string, password: string) => Promise<boolean>;
    register: (name: string, email: string, password: string, phone?: string, role?: string) => Promise<boolean>;
    logout: () => void;
}

const AppContext = createContext<AppContextType | null>(null);

interface Props {
    children: React.ReactNode;
}

export const AppContextProvider = ({ children }: Props) => {
    const [user, setUser] = useState<UserType | null>(null);
    const [token, setToken] = useState<string | null>(localStorage.getItem("token"));
    const [loading, setLoading] = useState<boolean>(true);
    const [isAuthModalOpen, setAuthModalOpen] = useState<boolean>(false);
    const [authModalTab, setAuthModalTab] = useState<"login" | "register">("login");

    const openAuthModal = (tab: "login" | "register" = "login") => {
        setAuthModalTab(tab);
        setAuthModalOpen(true);
    };

    const login = async (email: string, password: string): Promise<boolean> => {
       try{
          const res = await api.post("/auth/login", {email,password});
          const {token: userToken, ...userData} = res.data;

          localStorage.setItem("token", userToken)
          setToken(userToken)
          setUser(userData)
          toast.success(`Welcome back, ${userData.name}`)
          return true;

       } catch (error: any) {
            toast.error(error?.response?.data?.message || error?.message || "Failed to sign in");
            return false;
       }
    };

    const register = async (name: string, email: string, password: string, phone?: string, role?: string): Promise<boolean> => {
        try{
          const res = await api.post("/auth/register", {name, email,password,phone,role});
          const {token: userToken, ...userData} = res.data;

          localStorage.setItem("token", userToken)
          setToken(userToken)
          setUser(userData)
          toast.success(`Welcome to Dinezy Club!`)
          return true;

       } catch (error: any) {
            toast.error(error?.response?.data?.message || error?.message || "Failed to create account");
            return false;
       }
    };

    const logout = () => {
        localStorage.removeItem("token");
        setToken(null);
        setUser(null);
        window.location.href = "/";
    };

    useEffect(() => {
        const loadUser = async () => {
            if (token) {
                try {
                    const res = await api.get("/auth/me");
                    setUser(res.data);
                } catch {
                    localStorage.removeItem("token");
                    setToken(null);
                    setUser(null);
                }
            }
            setLoading(false);
        };
        loadUser();
    }, [token]);

    const value: AppContextType = {
        user,
        token,
        loading,
        isAuthenticated: !!user,
        isAuthModalOpen,
        authModalTab,
        setAuthModalOpen,
        setAuthModalTab,
        openAuthModal,
        login,
        register,
        logout,
    };

    return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useAppContext = () => {
    const context = useContext(AppContext);
    if (!context) {
        throw new Error("useAppContext must be used within AppContextProvider");
    }
    return context;
};

// /* eslint-disable @typescript-eslint/no-explicit-any */
// /* eslint-disable react-refresh/only-export-components */
// import React, { createContext, useContext, useState, useEffect } from "react";
// import { dummyUser } from "../assets/assets.js";
// import api from "../lib/api.js";

// interface UserType {
//     _id: string;
//     name: string;
//     email: string;
//     phone?: string;
//     role: "user" | "admin" | "owner";
// }

// interface AppContextType {
//     user: UserType | null;
//     token: string | null;
//     loading: boolean;
//     isAuthenticated: boolean;
//     isAuthModalOpen: boolean;
//     setAuthModalOpen: (open: boolean) => void;
//     login: (email: string, password: string) => Promise<boolean>;
//     register: (name: string, email: string, password: string, phone?: string, role?: string) => Promise<boolean>;
//     logout: () => void;
// }

// const AppContext = createContext<AppContextType | null>(null);

// interface Props {
//     children: React.ReactNode;
// }

// export const AppContextProvider = ({ children }: Props) => {
//     const [user, setUser] = useState<UserType | null>(null);
//     const [token, setToken] = useState<string | null>(localStorage.getItem("token"));
//     const [loading, setLoading] = useState<boolean>(true);
//     const [isAuthModalOpen, setAuthModalOpen] = useState<boolean>(false);

//     const login = async (email: string, password: string): Promise<boolean> => {
//        try {
//         setLoading(true);
//         const res = await api.post("/auth/login", {email, password});
//         const {token: UserToken, ...userData} = res.data;

//         localStorage.setItem("token", UserToken)
//         setToken(userToken)
//         setUser(userData)
//         toast.success(`Welcome back, ${userData.name}`) 
//         return true;
//        } catch (error: any) {
//         toast.error(error?.response?.data?.message || error?.message);
//         return false
//        }finally{
//         setLoading(false);
//        }
//     };

//     const register = async (name: string, email: string, password: string, phone?: string, role?: string): Promise<boolean> => {
//         console.log(name, email, password, phone, role);
//         setToken(dummyUser.token);
//         setUser(dummyUser as any);
//         setToken(dummyUser.token);
//         localStorage.setItem("token", dummyUser.token);
//         return true;
//     };

//     const logout = () => {
//         localStorage.removeItem("token");
//         setToken(null);
//         setUser(null);
//         window.location.href = "/";
//     };

//     useEffect(() => {
//         const loadUser = async () => {
//             if (token) {
//                 setUser(dummyUser as any);
//             }
//             setLoading(false);
//         };
//         loadUser();
//     }, [token]);

//     const value: AppContextType = {
//         user,
//         token,
//         loading,
//         isAuthenticated: !!user,
//         isAuthModalOpen,
//         setAuthModalOpen,
//         login,
//         register,
//         logout,
//     };

//     return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
// };

// export const useAppContext = () => {
//     const context = useContext(AppContext);
//     if (!context) {
//         throw new Error("useAppContext must be used within AppContextProvider");
//     }
//     return context;
// };
