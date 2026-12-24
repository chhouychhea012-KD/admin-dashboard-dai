import {request} from "@playwright/test";
export default async function setup(){
 const old=process.env.CND_E2E_BOOTSTRAP_PASSWORD;
 if(!old)return;
 const api=await request.newContext({baseURL:process.env.CND_E2E_BASE_URL||"http://127.0.0.1:3000"});
 async function post(path:string,data:unknown){
  const csrf=await api.get("/api/v1/auth/csrf");const {token}=await csrf.json();
  const res=await api.post("/api/v1"+path,{data,headers:{"X-XSRF-TOKEN":token}});
  if(!res.ok())throw new Error("E2E bootstrap failed at "+path+" ("+res.status()+")");
  return res;
 }
 try{
  const login=await post("/auth/login",{email:process.env.CND_E2E_ADMIN_EMAIL,password:old});
  const session=await login.json();
  if(session.mustChangePassword)await post("/auth/change-password",{currentPassword:old,newPassword:process.env.CND_E2E_ADMIN_PASSWORD});
 }finally{await api.dispose()}
}
